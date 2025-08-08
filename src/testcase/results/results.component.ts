// Updated results.component.ts
import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import * as XLSX from 'xlsx';
import { TestCaseService } from 'src/app/shared/services/test-case.service';
import { TestRunService } from 'src/app/shared/services/test-run.service';
import { TestSuiteService } from 'src/app/shared/services/test-suite.service';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';

@Component({
  selector: 'app-results',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './results.component.html',
  styleUrls: ['./results.component.css']
})
export class ResultsComponent {
  private testCaseService = inject(TestCaseService);
  private testRunService = inject(TestRunService);
  private testSuiteService = inject(TestSuiteService);
  private route = inject(ActivatedRoute);

  selectedModule = signal<string>('');
  filterStatus = signal<'All' | 'Pass' | 'Fail' | 'Pending'>('All');
  selectedProductId = signal<string>('');

  // Convert computed to observables
  modules$ = this.testCaseService.getModulesByProduct(this.selectedProductId());
  testCases$ = this.testCaseService.getTestCasesByModule(this.selectedModule());
  
  // Convert filteredTestCases to a computed signal based on observable
  filteredTestCases = computed(() => {
    const status = this.filterStatus();
    // Use a signal or subscribe to the observable instead of '| async'
    let testCases: any[] = [];
    this.testCases$.subscribe(tcList => {
      testCases = tcList;
    });
    return testCases?.filter(tc => 
      status === 'All' ? true : tc.result === status
    ) || [];
  });

  stats = computed(() => {
    let cases: any[] = [];
    this.testCases$.subscribe(tcList => {
      cases = tcList || [];
    });
    return {
      total: cases.length,
      pass: cases.filter(tc => tc.result === 'Pass').length,
      fail: cases.filter(tc => tc.result === 'Fail').length,
      pending: cases.filter(tc => !tc.result || tc.result === 'Pending').length
    };
  });

  // Test Run Results
  showTestRunResults = signal(false);
  selectedTestRunId = signal<string>('');
  testRuns$ = this.testRunService.getTestRuns(this.selectedProductId());
  selectedSuiteId = signal<string>('');
  expandedSuites = signal<Set<string>>(new Set());

  constructor() {
    this.route.queryParams.subscribe(params => {
      if (params['productId']) {
        this.selectedProductId.set(params['productId']);
      }
    });
  }

  // Update methods to use observables
  async getModuleName(moduleId: string): Promise<string> {
    const modules = await this.modules$.toPromise();
    const module = modules?.find(m => m.id === moduleId);
    return module ? module.name : 'Unknown Module';
  }

  // Update export methods to use real data
  async exportResults(): Promise<void> {
    const module = (await this.modules$.pipe(
      map(modules => modules?.find(m => m.id === this.selectedModule()))
    ).toPromise());
    
    if (!module) return;

    const testCases = this.filteredTestCases() || [];
    
    const data = testCases.map((tc, index) => ({
      'Sl.No': index + 1,
      'Test Case ID': tc.testCaseId,
      'Use Case': tc.useCase,
      'Scenario': tc.scenario,
      'Steps': tc.steps?.map((s: any) => s.steps).join('\n') || '',
      'Expected': tc.steps?.map((s: { expectedResult: string }) => s.expectedResult).join('\n') || '',
      'Result': tc.result || '',
      'Actual': tc.actual || '',
      'Remarks': tc.remarks || '',
      ...tc.attributes?.reduce((acc: Record<string, string>, attr: { key: string; value: string }) => {
        acc[attr.key] = attr.value;
        return acc;
      }, {} as Record<string, string>)
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Test Results');
    XLSX.writeFile(wb, `${module.name}_Test_Results.xlsx`);
  }
}