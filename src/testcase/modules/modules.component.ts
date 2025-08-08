import { Component, inject, signal, computed, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormArray, FormBuilder, FormGroup } from '@angular/forms';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { TestCaseService } from 'src/app/shared/services/test-case.service';
import { TestSuiteService } from 'src/app/shared/services/test-suite.service';
import { TestRunService } from 'src/app/shared/services/test-run.service';
import { 
  TestCaseDetailResponse,
  TestCaseResult,
  TestCaseAttribute,
  UpdateTestCaseRequest
} from 'src/app/shared/modles/test-case.model';
import { TestSuite } from 'src/app/shared/modles/test-suite.model';
import { TestRun, TestRunResponse } from 'src/app/shared/modles/test-run.model';
import { ProductModule } from 'src/app/shared/modles/module.model';
import { AlertComponent } from "src/app/shared/alert/alert.component";
import { catchError, forkJoin, of } from 'rxjs';
import { ModuleService } from 'src/app/shared/services/module.service';

@Component({
  selector: 'app-modules',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule, AlertComponent],
  templateUrl: './modules.component.html',
  styleUrls: ['./modules.component.css']
})
export class ModulesComponent implements OnDestroy {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private testCaseService = inject(TestCaseService);
  private testSuiteService = inject(TestSuiteService);
  private testRunService = inject(TestRunService);

  // State signals
  selectedModule = signal<string | null>(null);
  selectedVersion = signal<string>('all');
  productId = signal<string>('');
  isLoading = signal(false);
  errorMessage = signal<string | null>(null);

  // Data signals
  modules = signal<ProductModule[]>([]);
  testSuites = signal<TestSuite[]>([]);
  testCases = signal<TestCaseDetailResponse[]>([]);
  testRuns = signal<TestRun[]>([]);
  formArray = new FormArray<FormGroup>([]);

  // View states
  showViewTestCases = signal(false);
  showStartTesting = signal(false);
  showTestSuites = signal(false);
  showTestRuns = signal(false);
  selectedTestRunId = signal<string | null>(null);
  viewingSuiteId = signal<string | null>(null);

  constructor() {
    this.route.queryParamMap.subscribe(params => {
      const productId = params.get('productId');
      if (productId) {
        this.productId.set(productId);
        this.loadTestSuites(productId);
        this.loadTestRuns(productId);
        this.loadModules(productId);
      }
    });
  }

  ngOnDestroy(): void {
    this.formArray.clear();
  }

  loadModules(productId: string): void {
    this.isLoading.set(true);
    this.testCaseService.getModulesByProduct(productId).pipe(
      catchError(err => {
        this.errorMessage.set('Failed to load modules');
        console.error(err);
        return of([]);
      })
    ).subscribe(modules => {
      this.modules.set(modules);
      this.isLoading.set(false);
    });
  }

  loadTestCases(moduleId: string): void {
    this.isLoading.set(true);
    this.testCaseService.getTestCasesByModule(moduleId).pipe(
      catchError(err => {
        this.errorMessage.set('Failed to load test cases');
        console.error(err);
        return of([]);
      })
    ).subscribe(testCases => {
      this.testCases.set(testCases);
      this.initializeFormForTestCases(testCases);
      this.isLoading.set(false);
    });
  }

  loadTestSuites(productId: string): void {
    this.isLoading.set(true);
    this.testSuiteService.getTestSuites(productId).pipe(
      catchError(err => {
        this.errorMessage.set('Failed to load test suites');
        console.error(err);
        return of([]);
      })
    ).subscribe(suites => {
      this.testSuites.set(suites);
      this.isLoading.set(false);
    });
  }

loadTestRuns(productId: string): void {
  this.isLoading.set(true);
  this.testRunService.getTestRuns(productId).pipe(
    catchError(err => {
      this.errorMessage.set('Failed to load test runs');
      console.error(err);
      return of([] as TestRun[]);
    })
  ).subscribe((runs: TestRunResponse[] | TestRun[]) => {
    this.testRuns.set(runs as TestRun[]); // Explicit cast
    this.isLoading.set(false);
  });
}


  initializeFormForTestCases(testCases: TestCaseDetailResponse[]): void {
    this.formArray.clear();
    testCases.forEach(testCase => {
      this.formArray.push(
        this.fb.group({
          result: [testCase.result || 'Pending'],
          actual: [testCase.actual || ''],
          remarks: [testCase.remarks || '']
        })
      );
    });
  }

  onModuleSelect(moduleId: string): void {
    this.selectedModule.set(moduleId);
    this.loadTestCases(moduleId);
    this.showViewTestCases.set(false);
    this.showStartTesting.set(false);
  }

  onVersionChange(version: string): void {
    this.selectedVersion.set(version);
    if (version === 'all') {
      this.loadTestCases(this.selectedModule()!);
    } else {
      this.testCases.update(cases => 
        cases.filter(tc => tc.version === version)
      );
    }
  }

  saveTestResults(): void {
    if (this.formArray.invalid) {
      this.errorMessage.set('Please fill all required fields');
      return;
    }

    this.isLoading.set(true);
    const formValues = this.formArray.value;
    const testCases = this.testCases();

    const updates = testCases.map((tc, index) => {
      const updateData: UpdateTestCaseRequest = {
        result: formValues[index]?.result as TestCaseResult || 'Pending',
        actual: formValues[index]?.actual || '',
        remarks: formValues[index]?.remarks || ''
      };
      return this.testCaseService.updateTestCase(
        tc.moduleId, 
        tc.id, 
        updateData
      ).pipe(
        catchError(err => {
          console.error(`Failed to update test case ${tc.testCaseId}`, err);
          return of(null);
        })
      );
    });

    forkJoin(updates).subscribe(() => {
      this.isLoading.set(false);
      this.errorMessage.set(null);
      this.loadTestCases(this.selectedModule()!);
    });
  }

  getModuleName(moduleId: string): string {
    const module = this.modules().find(m => m.id === moduleId);
    return module?.name || 'Unknown Module';
  }

  getSuiteName(suiteId: string): string {
    const suite = this.testSuites().find(s => s.id === suiteId);
    return suite?.name || 'Unknown Suite';
  }

  getRunName(runId: string): string {
    const run = this.testRuns().find(r => r.id === runId);
    return run?.name || 'Unknown Run';
  }

  viewTestSuite(suiteId: string): void {
    this.viewingSuiteId.set(suiteId);
    this.isLoading.set(true);
    this.testSuiteService.getTestSuiteWithCases(suiteId).pipe(
      catchError(err => {
        this.errorMessage.set('Failed to load test suite cases');
        console.error(err);
        return of(null);
      })
    ).subscribe(suite => {
      if (suite) {
        this.testCases.set(suite.testCases || []);
        this.initializeFormForTestCases(suite.testCases || []);
        this.showViewTestCases.set(true);
        this.showStartTesting.set(false);
      }
      this.isLoading.set(false);
    });
  }





startTestRun(runId: string): void {
  this.selectedTestRunId.set(runId);
  this.isLoading.set(true);
  this.testRunService.getTestRunById(this.productId(), runId).pipe(
    catchError(err => {
      this.errorMessage.set('Failed to load test run');
      console.error(err);
      return of(null);
    })
  ).subscribe(run => {
    if (run) {
      // Get test cases for each suite in parallel
      const testCaseObservables = run.testSuites.map(suite => 
        this.testSuiteService.getTestCasesForSuite(suite.id).pipe(
          catchError(() => of([] as TestCaseDetailResponse[])) // Handle errors for individual suites
      ));

      forkJoin(testCaseObservables).pipe(
        catchError(err => {
          this.errorMessage.set('Failed to load some test cases');
          console.error(err);
          return of([]);
        })
      ).subscribe(suiteCases => {
        const testCases = suiteCases.flat();
        this.testCases.set(testCases);
        this.initializeFormForTestCases(testCases);
        this.showStartTesting.set(true);
        this.showViewTestCases.set(false);
        this.isLoading.set(false);
      });
    } else {
      this.isLoading.set(false);
    }
  });
}
}