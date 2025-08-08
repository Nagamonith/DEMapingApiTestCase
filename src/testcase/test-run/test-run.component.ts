import { Component, effect, inject, signal, WritableSignal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TestRunService } from 'src/app/shared/services/test-run.service';
import { TestSuiteService } from 'src/app/shared/services/test-suite.service';
import { AlertComponent } from 'src/app/shared/alert/alert.component';
import { ActivatedRoute } from '@angular/router';
import { combineLatest, map, switchMap, Observable, of } from 'rxjs';
import { TestRunResponse, CreateTestRunRequest, AssignTestSuitesRequest } from 'src/app/shared/modles/test-run.model';
import { TestSuiteResponse } from 'src/app/shared/modles/test-suite.model';
function signalToObservable<T>(signal: WritableSignal<T>): Observable<T> {
  return new Observable<T>(subscriber => {
    const watcher = effect(() => {
      subscriber.next(signal());
    });
    return () => {
      watcher.destroy();
    };
  });
}
@Component({
  selector: 'app-test-run',
  standalone: true,
  imports: [CommonModule, FormsModule, AlertComponent],
  templateUrl: './test-run.component.html',
  styleUrls: ['./test-run.component.css']
})
export class TestRunComponent {
  private testRunService = inject(TestRunService);
  private testSuiteService = inject(TestSuiteService);
  private route = inject(ActivatedRoute);

  // Form fields
  runName: string = '';
  runDescription: string = '';

  // Component state
  mode = signal<'list' | 'add' | 'edit'>('list');
  selectedRunId = signal<string>('');
  selectedSuiteIds = signal<string[]>([]);
  currentProductId = signal<string>('');
  suiteSearchTerm = signal<string>('');

  // Alert state
  showAlert = signal(false);
  alertMessage = signal('');
  alertType = signal<'success' | 'error' | 'warning'>('success');
  isConfirmAlert = signal(false);
  pendingDeleteId = signal<string | null>(null);
  

  // Data streams
  testRuns$: Observable<TestRunResponse[]> = this.route.queryParamMap.pipe(
    switchMap(params => {
      const productId = params.get('productId') || '';
      this.currentProductId.set(productId);
      return productId ? this.testRunService.getTestRuns(productId) : of([]);
    })
  );

  testSuites$: Observable<TestSuiteResponse[]> = this.route.queryParamMap.pipe(
    switchMap(params => {
      const productId = params.get('productId') || '';
      return productId ? this.testSuiteService.getTestSuites(productId) : of([]);
    })
  );

filteredTestSuites$: Observable<TestSuiteResponse[]> = combineLatest([
  this.testSuites$,
  signalToObservable(this.suiteSearchTerm)
]).pipe(
  map(([suites, searchTerm]) => {
    if (!searchTerm) return suites;
    const term = searchTerm.toLowerCase();
    return suites.filter(suite => 
      suite.name.toLowerCase().includes(term) ||
      (suite.description && suite.description.toLowerCase().includes(term))
    );
  })
);

  constructor() {}

  // UI Actions
  startAddNewRun(): void {
    this.mode.set('add');
    this.runName = '';
    this.runDescription = '';
    this.selectedSuiteIds.set([]);
  }

  startEditRun(run: TestRunResponse): void {
    this.mode.set('edit');
    this.selectedRunId.set(run.id);
    this.runName = run.name;
    this.runDescription = run.description || '';
    this.selectedSuiteIds.set(run.testSuites?.map(suite => suite.id) || []);
  }

  cancelEdit(): void {
    this.mode.set('list');
    this.selectedRunId.set('');
    this.selectedSuiteIds.set([]);
    this.showAlert.set(false);
  }

  toggleSuiteSelection(suiteId: string, isChecked: boolean): void {
    this.selectedSuiteIds.update(current => 
      isChecked ? [...current, suiteId] : current.filter(id => id !== suiteId)
    );
  }

  isSuiteSelected(suiteId: string): boolean {
    return this.selectedSuiteIds().includes(suiteId);
  }

  // CRUD Operations
  async saveTestRun(): Promise<void> {
    if (!this.runName.trim()) {
      this.showAlertMessage('Test run name is required', 'error');
      return;
    }

    const productId = this.currentProductId();
    if (!productId) {
      this.showAlertMessage('Product ID is required', 'error');
      return;
    }

    try {
      if (this.mode() === 'add') {
        const newRun = await this.testRunService.createTestRun(
          productId,
          { name: this.runName, description: this.runDescription }
        ).toPromise();

        if (newRun?.id && this.selectedSuiteIds().length > 0) {
          await this.assignSuitesToRun(newRun.id);
        }

        this.showAlertMessage('Test run created successfully', 'success');
      } else {
        const runId = this.selectedRunId();
        await this.testRunService.updateTestRunStatus(
          productId,
          runId,
          'In Progress' // Default status when updating
        ).toPromise();

        if (this.selectedSuiteIds().length > 0) {
          await this.assignSuitesToRun(runId);
        }

        this.showAlertMessage('Test run updated successfully', 'success');
      }

      this.cancelEdit();
    } catch (error) {
      this.showAlertMessage('Failed to save test run', 'error');
      console.error('Save error:', error);
    }
  }

  private async assignSuitesToRun(runId: string): Promise<void> {
    await this.testRunService.assignTestSuitesToRun(
      runId,
      { testSuiteIds: this.selectedSuiteIds() }
    ).toPromise();
  }

  confirmDeleteRun(runId: string): void {
    this.pendingDeleteId.set(runId);
    this.alertMessage.set('Are you sure you want to delete this test run?');
    this.alertType.set('warning');
    this.isConfirmAlert.set(true);
    this.showAlert.set(true);
  }

  async handleConfirmDelete(): Promise<void> {
    const runId = this.pendingDeleteId();
    if (!runId) return;

    try {
      await this.testRunService.deleteTestRun(this.currentProductId(), runId).toPromise();
      this.showAlertMessage('Test run deleted successfully', 'success');
    } catch (error) {
      this.showAlertMessage('Failed to delete test run', 'error');
      console.error('Delete error:', error);
    } finally {
      this.pendingDeleteId.set(null);
      this.isConfirmAlert.set(false);
    }
  }

  // Helper methods
  private showAlertMessage(message: string, type: 'success' | 'error' | 'warning'): void {
    this.alertMessage.set(message);
    this.alertType.set(type);
    this.showAlert.set(true);
    setTimeout(() => this.showAlert.set(false), 3000);
  }

  formatDate(date: Date | string): string {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}