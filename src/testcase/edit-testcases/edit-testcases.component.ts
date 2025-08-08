import { Component, inject, signal, OnInit } from '@angular/core';
import { FormBuilder, FormArray, Validators, ReactiveFormsModule, FormsModule, FormGroup } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { TestCaseService } from 'src/app/shared/services/test-case.service';
import { CreateTestCaseRequest } from 'src/app/shared/modles/test-case.model';
import { ModuleService } from 'src/app/shared/services/module.service';
import { 
  TestCaseDetailResponse,
  ManualTestCaseStep,
  TestCaseAttribute,
  UpdateTestCaseRequest,
  TestCaseAttributeRequest
} from 'src/app/shared/modles/test-case.model';
import { ModuleAttribute, ProductModule } from 'src/app/shared/modles/module.model';
import { AlertComponent } from "src/app/shared/alert/alert.component";
import { catchError, of } from 'rxjs';

@Component({
  selector: 'app-edit-testcases',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, RouterModule, AlertComponent],
  templateUrl: './edit-testcases.component.html',
  styleUrls: ['./edit-testcases.component.css']
})
export class EditTestcasesComponent implements OnInit {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private testCaseService = inject(TestCaseService);
  private moduleService = inject(ModuleService);

  selectedModule = signal<string>('');
  productId = signal<string>('');
  modules = signal<ProductModule[]>([]);
  testCases = signal<TestCaseDetailResponse[]>([]);
  filteredTestCases = signal<TestCaseDetailResponse[]>([]);
  versions = signal<string[]>([]);
  moduleAttributes = signal<TestCaseAttribute[]>([]);
  isLoading = signal(false);
  errorMessage = signal<string | null>(null);

  form = this.fb.group({
    id: [''],
    moduleId: ['', Validators.required],
    version: ['v1.0', Validators.required],
    testCaseId: ['', [Validators.required, Validators.pattern(/^TC\d+/)]],
    useCase: ['', Validators.required],
    scenario: ['', Validators.required],
    steps: ['', Validators.required],
    expectedResult: ['', Validators.required],
    result: ['Pending'],
    actual: [''],
    remarks: [''],
    testType: ['Manual'],
    testTool: [''],
    attributes: this.fb.array([])
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const moduleId = params.get('moduleId');
      if (moduleId) {
        this.selectedModule.set(moduleId);
        this.loadTestCases(moduleId);
        this.loadModuleAttributes(moduleId);
      }
    });

    this.route.queryParamMap.subscribe(params => {
      const productId = params.get('productId');
      if (productId) {
        this.productId.set(productId);
        this.loadModules(productId);
      }
    });
  }

  get attributes(): FormArray {
    return this.form.get('attributes') as FormArray;
  }

  loadModules(productId: string): void {
    this.isLoading.set(true);
    this.moduleService.getModulesByProduct(productId).pipe(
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
      this.filteredTestCases.set(testCases);
      this.isLoading.set(false);
      
      // Extract unique versions
      const uniqueVersions = [...new Set(testCases.map(tc => tc.version))];
      this.versions.set(uniqueVersions);
    });
  }

loadModuleAttributes(moduleId: string): void {
  this.isLoading.set(true);
  this.moduleService.getModuleAttributes(moduleId).pipe(
    catchError(err => {
      this.errorMessage.set('Failed to load module attributes');
      console.error(err);
      return of([] as ModuleAttribute[]);
    })
  ).subscribe((attributes: ModuleAttribute[]) => {
    // Convert ModuleAttribute to TestCaseAttribute
    const testCaseAttributes = attributes.map(attr => ({
      key: attr.key,
      value: attr.value || '',
      type: attr.type,
      isRequired: attr.isRequired
    } as TestCaseAttribute));
    
    this.moduleAttributes.set(testCaseAttributes);
    this.isLoading.set(false);
  });
}

  startEditing(testCase: TestCaseDetailResponse): void {
    this.form.reset();
    this.attributes.clear();

    // Convert steps array to single text
    const stepsText = testCase.steps?.map(step => step.steps).join('\n\n') || '';
    
    this.form.patchValue({
      id: testCase.id,
      moduleId: testCase.moduleId,
      version: testCase.version,
      testCaseId: testCase.testCaseId,
      useCase: testCase.useCase,
      scenario: testCase.scenario,
      steps: stepsText,
      expectedResult: testCase.steps?.[0]?.expectedResult || '',
      result: testCase.result || 'Pending',
      actual: testCase.actual || '',
      remarks: testCase.remarks || '',
      testType: testCase.testType || 'Manual'
    });

    // Add attributes
    this.moduleAttributes().forEach(attr => {
      const existingValue = testCase.attributes?.find(a => a.key === attr.key)?.value || '';
      this.addAttribute(attr.key, existingValue);
    });
  }

  addAttribute(key = '', value = ''): void {
    this.attributes.push(
      this.fb.group({
        key: [key, Validators.required],
        value: [value, Validators.required]
      })
    );
  }

  saveTestCase(): void {
    if (this.form.invalid) {
      this.errorMessage.set('Please fill all required fields correctly');
      return;
    }

    const formValue = this.form.value;
    const testCaseId = formValue.testCaseId || Date.now().toString();

    // Convert steps text back to steps array
    const stepsArray = formValue.steps?.split('\n\n')
      .filter((s: string) => s.trim() !== '')
      .map((stepText: string) => ({
        testCaseId: testCaseId,
        steps: stepText,
        expectedResult: formValue.expectedResult || ''
      })) || [];

    const testCaseData: UpdateTestCaseRequest = {
  useCase: formValue.useCase || '',
  scenario: formValue.scenario || '',
  testType: formValue.testType as 'Manual' | 'Automation' || 'Manual',
  testTool: formValue.testTool || undefined, // Handle null case
  result: formValue.result as 'Pass' | 'Fail' | 'Pending' || 'Pending',
  actual: formValue.actual || '',
  remarks: formValue.remarks || '',
  steps: stepsArray,
  attributes: this.attributes.value || []
};

    this.isLoading.set(true);
    const moduleId = this.selectedModule();
    const testCaseIdToUpdate = formValue.id || '';

    if (testCaseIdToUpdate) {
      // Update existing test case
      this.testCaseService.updateTestCase(moduleId, testCaseIdToUpdate, testCaseData).pipe(
        catchError(err => {
          this.errorMessage.set('Failed to update test case');
          console.error(err);
          return of(null);
        })
      ).subscribe(() => {
        this.isLoading.set(false);
        this.loadTestCases(moduleId);
        this.errorMessage.set(null);
      });
    } else {
      // Create new test case
      const createData = {
        ...testCaseData,
        moduleId: moduleId,
        version: formValue.version || 'v1.0',
        testCaseId: testCaseId
      } as CreateTestCaseRequest;

      this.testCaseService.createTestCase(moduleId, createData).pipe(
        catchError(err => {
          this.errorMessage.set('Failed to create test case');
          console.error(err);
          return of(null);
        })
      ).subscribe(() => {
        this.isLoading.set(false);
        this.loadTestCases(moduleId);
        this.errorMessage.set(null);
      });
    }
  }

  deleteTestCase(id: string): void {
    if (!confirm('Are you sure you want to delete this test case?')) return;

    this.isLoading.set(true);
    this.testCaseService.deleteTestCase(this.selectedModule(), id).pipe(
      catchError(err => {
        this.errorMessage.set('Failed to delete test case');
        console.error(err);
        return of(null);
      })
    ).subscribe(() => {
      this.isLoading.set(false);
      this.loadTestCases(this.selectedModule());
      this.errorMessage.set(null);
    });
  }

  getModuleName(moduleId: string): string {
    const module = this.modules().find(m => m.id === moduleId);
    return module?.name || 'Unknown Module';
  }
}