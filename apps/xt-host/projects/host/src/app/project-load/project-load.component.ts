import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  linkedSignal,
  OnInit,
  resource,
  runInInjectionContext
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Button } from '@openng/optimus-ui/button';
import { ProgressSpinner } from '@openng/optimus-ui/progressspinner';
import { dashboardUrlFromBaseHref } from '../app.component';
import { AppConfigService, AppLoadingStatus, ProjectNotFoundError } from '../shared/app-config/app-config.service';
import { ActivatedRoute, Router } from '@angular/router';
import { ApplicationModelManagerService } from '../application-model-manager/application-model-manager.service';
import { XtStoreManagerService } from 'xt-store';
import { XtApiStoreProvider, XtMemoryStoreProvider } from 'xt-store';
import { XT_PROJECT_TYPE, XtBaseContext, XtResolverService } from 'xt-components';
import { ErrorHandlerService } from '../error-handler/error-handler.service';

@Component({
  selector: 'app-project-load',
  imports: [Button, ProgressSpinner],
  providers: [],
  templateUrl: './project-load.component.html',
  styleUrl: './project-load.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProjectLoadComponent implements OnInit {
  protected readonly route = inject(ActivatedRoute);
  protected readonly router = inject(Router);

  protected readonly appMgr=inject(ApplicationModelManagerService);
  protected readonly appConfig = inject(AppConfigService);
  protected readonly storeMgr = inject(XtStoreManagerService);
  protected readonly resolver=inject(XtResolverService);
  protected readonly errorHandler = inject(ErrorHandlerService);

  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);

  ngOnInit() {
      // Either we get the complete project definition, or only the name to be read from project API
    let projectName:string = 'Coffee Beans Evaluation';
    let project = this.route.snapshot.queryParamMap.get('prjDef');
    if (project==null) {
      let givenPrjName = this.route.snapshot.paramMap.get('projectName');
      if ((givenPrjName==null) || (givenPrjName.length==0)) {
        projectName = this.route.snapshot.queryParamMap.get('project')??projectName;
      } else projectName=givenPrjName;
    }

    const repoName = this.route.snapshot.paramMap.get('repoName') ?? this.route.snapshot.queryParamMap.get('repository')?? 'default';
    this.appConfig.updateConfigName(repoName); // Load the default config
    if (project!=null) {
      this.appConfig.updateProjectDefinition(project);
    }else {
      this.appConfig.updateProjectName(projectName);
    }
  }

  combinedloadingStatus = linkedSignal<AppLoadingStatus>( () => {
      const ret = this.appConfig.loadingStatus();
      if (!ret.allLoaded) {
         return ret;
      }
      else {
        const noAction = this.moveToNextPage.value() === false;
        return {
          status: noAction ? 'Error' : this.moveToNextPage.status(),
          allLoaded:true,
          item: 'Action',
          message: noAction ? 'No displayable action found' : undefined
      }
    }
  });

  readonly dashboardUrl = computed(() => dashboardUrlFromBaseHref(this.document.baseURI));

  protected readonly isError = computed(() => {
    const status = this.combinedloadingStatus();
    return status.status === 'Error' || status.status.toLowerCase() === 'error';
  });

  protected readonly projectNotFound = computed(() =>
    this.combinedloadingStatus().error instanceof ProjectNotFoundError);

  protected readonly pluginError = computed(() =>
    this.combinedloadingStatus().item === 'Plugin');

  protected readonly errorTitle = computed(() => {
    const status = this.combinedloadingStatus();
    if (this.projectNotFound()) return 'Project not found';
    if (status.message === 'No displayable action found') return 'No displayable action found';
    switch (status.item) {
      case 'Plugin': return 'Could not load plugins';
      case 'Config': return 'Could not load repository configuration';
      case 'Action': return 'Could not open project';
      default: return 'Could not load project';
    }
  });

  protected readonly errorMessage = computed(() => {
    const status = this.combinedloadingStatus();
    return status.message ?? 'An unexpected error occurred while loading the project.';
  });

  protected readonly errorHint = computed(() => {
    if (this.projectNotFound()) {
      return 'Check the project name in the URL, or make sure the project exists in the project API or is deployed as assets/projects/<project>.json.';
    }
    if (this.pluginError()) {
      return 'Remote plugins may be blocked by CORS when running locally. Use ?repository=local with the plugin dev servers running, or ?repository=none, or enable CORS on the remote plugin host.';
    }
    return undefined;
  });

  protected loadDefaultProject() {
    this.router.navigate(['/project']);
  }

  moveToNextPage = resource({
    params: ()=> {
      return this.appConfig.loadingStatus().allLoaded;
    },
    loader: ((option) => {
      if (option.params) {
        this.appMgr.setModel (this.appConfig.project.value());
        this.updateDefaultStore (this.appMgr.getDefaultSharing());
        // Register the types defined in the project
        const newTypes = this.appMgr.getApplicationTypes ();
        if (newTypes!=null) {
          this.resolver.registerTypes(newTypes);
          this.resolver.resolvePendingReferences();
        }

        // All plug-ins are loaded and registered: let them calculate the
        // actions (menus) available for the 'project' type and its content.
        const projectContext = new XtBaseContext('FULL_VIEW')
          .setDisplayValue(this.appMgr.getModel(), XT_PROJECT_TYPE);
        const actions = this.resolver.possibleActions(projectContext);
        this.appMgr.setActions(actions);

        // Open the first plugin-provided action; the host does not decide
        // which workflows or reports are offered for the project.
        const firstAction = actions[0];
        if (firstAction != null)
          return this.router.navigate(['action', firstAction.name]);
      }
      return Promise.resolve(false);
  })
});

  updateDefaultStore(sharingMode: string | undefined) {
    if( sharingMode == 'Dont-code users') {
      const apiUrl = this.appConfig.config.value()?.storeApiUrl;
      if (apiUrl != null) {
          runInInjectionContext(this.injector, () => {
          try {
            const apiProvider = inject(XtApiStoreProvider);
            apiProvider.apiUrl = apiUrl;

            const docUrl=this.appConfig.config.value()?.documentApiUrl;
            if (docUrl!=null) {
              apiProvider.docUrl = docUrl;
            }
            this.storeMgr.setDefaultStoreProvider(apiProvider);
          } catch(err) {
            console.error (err);
          }

          });
      }
    } else {
      // For now, just memory
      this.storeMgr.setDefaultStoreProvider(new XtMemoryStoreProvider());
    }
  }

}

function bufferToString(buffer: ArrayBuffer): string {
  return String.fromCharCode.apply(null, Array.from(new Uint16Array(buffer)));
}

function stringToBuffer(value: string): ArrayBuffer {
  let buffer = new ArrayBuffer(value.length * 2); // 2 bytes per char
  let view = new Uint16Array(buffer);
  for (let i = 0, length = value.length; i < length; i++) {
    view[i] = value.charCodeAt(i);
  }
  return buffer;
}

