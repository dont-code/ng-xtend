import { computed, inject, Injectable, resource, ResourceRef, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { XtResolverService } from 'xt-components';

import { registerDefaultPlugin } from 'xt-plugin-default';
import { DcPluginModel, DcRepositoryModel } from '../models/dc-repository-model';
import { loadRemoteModule } from '@angular-architects/native-federation';
import { registerWorkflowPlugin } from 'xt-plugin-workflow';

/** Raised when a project definition cannot be found in the project API nor in the local assets. */
export class ProjectNotFoundError extends Error {
  constructor(readonly projectName: string, readonly assetStatus?: number) {
    super(`Project "${projectName}" was not found in the project API or in local assets (assets/projects/${encodeURIComponent(projectName)}.json).`);
    this.name = 'ProjectNotFoundError';
  }
}

export type AppLoadingStatus = {
  status: string;
  item: string;
  allLoaded: boolean;
  message?: string;
  error?: unknown;
};

@Injectable({
  providedIn: 'root'
})
export class AppConfigService {

  protected configResources = {
    configName: signal<string|undefined>(undefined),
    projectName: signal<string|undefined>(undefined),
    projectDefinition: signal<string|undefined>(undefined)
  }

  protected resolverService = inject (XtResolverService);
  protected document = inject(DOCUMENT);

  loadingStatus = computed<AppLoadingStatus> (() => {

    let overallStatus = 'Idle';

    const statuses: {[key:string]:ResourceRef<any>} = {
      "Config": this.config,
      "Plugin": this.plugins,
      "Project": this.project
    }

    for (const name in statuses) {
      switch (statuses[name].status()) {
        case 'error': {
          const error = statuses[name].error();
          return {
            status: 'Error',
            item: name,
            allLoaded:false,
            message: this.formatError(error),
            error
          };
        }
        case  'reloading':
        case  'loading':
          return {
            status: 'Loading',
            item: name,
            allLoaded:false
          }
        case 'resolved':
        case 'local':
          overallStatus = "Loaded";
          break;
      }
    }

    return {
      status: overallStatus,
      allLoaded:(overallStatus=='Loaded'),
      item: 'All'
    }
  });

  constructor() { }

  // We have to maintain an initialization flow: Load the config, then the plugins, then the project. That means 3 resources
  // First we load the config
  config = resource ({
    params: () => {
      return this.configResources.configName();
    },
    loader: (configName) => this.loadConfig(configName.params)
  });

  protected async loadConfig(configName: string | undefined): Promise<DcRepositoryModel | undefined> {
    if (configName==null) return undefined;
    const fromApi = await this.loadConfigFromApi(configName);
    const config = fromApi ?? await this.loadConfigFromFile(configName);
    if (config==null) return undefined;
    const resolved = this.resolveRepositoryUrls(config);
    if (fromApi!=null && !resolved.projectApiUrl) {
      resolved.projectApiUrl = this.projectApiUrlFromRepositoryUrl(this.repositoryApiUrl(configName));
    }
    return resolved;
  }

  protected async loadConfigFromFile(configName: string): Promise<DcRepositoryModel | undefined> {
    const configUrl = 'assets/config/'+configName+'.json';
    const response = await fetch(configUrl);
    const config = await response.json() as DcRepositoryModel;
    console.debug("Config read from file", config);
    return config;
  }

  protected async loadConfigFromApi(configName: string): Promise<DcRepositoryModel | undefined> {
    const repositoryUrl = this.repositoryApiUrl(configName);
    try {
      const response = await fetch(repositoryUrl, {headers: {Accept: 'application/json'}});
      if (response.ok) {
        const config = await response.json() as DcRepositoryModel;
        console.debug("Config read from repository API", config);
        return config;
      }
      if (response.status !== 404) {
        console.debug("Repository API returned", response.status, "for", configName, "- using local config file");
      }
    } catch (error) {
      console.debug("Repository API unavailable, using local config file", error);
    }
    return undefined;
  }

  protected resolveUrl(url: string | undefined): string | undefined {
    if (url==null || url==='') return url;
    if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(url)) return url;
    const base = this.document.baseURI || this.document.defaultView?.location?.href;
    if (!base) return url;
    try {
      return new URL(url, base).toString();
    } catch {
      return url;
    }
  }

  protected resolveRepositoryUrls(config: DcRepositoryModel): DcRepositoryModel {
    const resolved: DcRepositoryModel & Record<string, any> = {...config};
    for (const field of [
      'projectApiUrl', 'storeApiUrl', 'documentApiUrl',
      'generateApiUrl', 'applicationHostUrl', 'webSocketUrl'
    ]) {
      if (typeof resolved[field] === 'string') {
        resolved[field] = this.resolveUrl(resolved[field]);
      }
    }
    if (config.plugins!=null) {
      resolved.plugins = config.plugins.map(plugin => ({
        ...plugin,
        info: {
          ...plugin.info,
          'remote-entry': this.resolveUrl(plugin.info?.['remote-entry']) ?? ''
        }
      }));
    }
    return resolved;
  }

  protected repositoryApiUrl(configName: string): string {
    const base = this.document.baseURI || this.document.defaultView?.location?.href || '';
    return new URL('../../api/project/repository/'+encodeURIComponent(configName), base).toString();
  }

  protected projectApiUrlFromRepositoryUrl(repositoryUrl: string): string {
    const url = new URL(repositoryUrl);
    const repositoryIndex = url.pathname.lastIndexOf('/repository/');
    if (repositoryIndex >= 0) {
      url.pathname = url.pathname.substring(0, repositoryIndex);
    }
    return url.toString();
  }

  // Then the plugins
  plugins = resource({
    params: () => {
      return this.config.value();
    },
    loader:(prop) =>  {
      if (prop.params!=null)
        return this.loadPlugins(prop.params);
      else return Promise.resolve(false);
    }});

  // Then the project
  project = resource({
    params: () => {
      const ret= {
        pluginsLoaded: (this.plugins.status()=='resolved')||(this.plugins.status()=='local'),
        projectUrl:this.config.value()?.projectApiUrl,
        projectName: this.configResources.projectName(),
        projectDefinition: this.configResources.projectDefinition()
      }
      return ret;
    },
    loader: (options) => {
      if (options.params.pluginsLoaded) {
        if (options.params.projectDefinition!=null) {
          const jsonDef=JSON.parse(options.params.projectDefinition);
          return Promise.resolve(jsonDef);
        } else if (options.params.projectName!=null) {
          return this.loadProject(options.params.projectName, options.params.projectUrl);
        }else {
          return Promise.reject('No project name to load');
        }
      } else {
        return Promise.resolve();
      }
    }
  });

  protected async loadProject(projectName: string, projectApiUrl?: string): Promise<any> {
    const fromApi = projectApiUrl ? await this.loadProjectFromApi(projectName, projectApiUrl) : undefined;
    return fromApi ?? this.loadProjectFromFile(projectName);
  }

  protected async loadProjectFromApi(projectName: string, projectApiUrl: string): Promise<any | undefined> {
    try {
      const projectUrl = new URL(encodeURIComponent(projectName), projectApiUrl.endsWith('/') ? projectApiUrl : projectApiUrl + '/').toString();
      const response = await fetch(projectUrl, {headers: {Accept: 'application/json'}});
      if (response.ok) {
        const project = await response.json();
        console.debug("Project read from project API", project);
        return project;
      }
      console.debug("Project API returned", response.status, "for", projectName, "- using local project file");
    } catch (error) {
      console.debug("Project API unavailable, using local project file", error);
    }
    return undefined;
  }

  protected async loadProjectFromFile(projectName: string): Promise<any> {
    const projectUrl = 'assets/projects/' + encodeURIComponent(projectName) + '.json';
    const response = await fetch(projectUrl, {headers: {Accept: 'application/json'}});
    if (!response.ok) {
      throw new ProjectNotFoundError(projectName, response.status);
    }
    const project = await response.json();
    console.debug("Project read from file", project);
    return project;
  }

  protected formatError(error: unknown): string {
    if (error instanceof Error) return error.message;
    if (Array.isArray(error)) return error.map(e => this.formatError(e)).join('; ');
    if (error == null) return 'Unknown error';
    return String(error);
  }

  async loadPlugins (config:DcRepositoryModel): Promise< boolean> {
    registerDefaultPlugin(this.resolverService);
    registerWorkflowPlugin (this.resolverService);
    if (config.plugins!=null) {
      const errors=new Array();
      for (const plugin of config.plugins) {
        try {
          await this.loadPlugin (plugin);
        } catch (e) {
          errors.push (e);
        }
      }
      if (errors.length > 0) {
        return Promise.reject(errors);
      }
      // Once all plugins are loaded, we resolve all type references
      this.resolverService.resolvePendingReferences();
    }
    return Promise.resolve(true);
  }

  async loadPlugin (plugin:DcPluginModel): Promise<boolean> {
    const url=plugin.info['remote-entry'];
    if (url==null) throw new Error ("No url for plugin "+ plugin['display-name']);
    const module = await loadRemoteModule({
      remoteEntry: url,
      exposedModule: './Register'
    });
    // Registration also loads the stylesheets declared by the plugin, if any
    return this.resolverService.registerPluginModule (module, url)!=null;
  }

  updateConfigName (newUrl:string ) {
    this.configResources.configName.set(newUrl);
  }

  updateProjectName (newName:string) {
    this.configResources.projectName.set(newName);
  }

  updateProjectDefinition (prjDef:string) {
    this.configResources.projectDefinition.set(prjDef);
  }


}
