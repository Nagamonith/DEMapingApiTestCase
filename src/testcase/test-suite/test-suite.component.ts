import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TestSuiteService } from 'src/app/shared/services/test-suite.service';
import { TestCaseService } from 'src/app/shared/services/test-case.service';
import { AlertComponent } from 'src/app/shared/alert/alert.component';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-test-suite',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, AlertComponent],
  templateUrl: './test-suite.component.html',
  styleUrls: ['./test-suite.component.css']
})
export class TestSuiteComponent {
  private testSuiteService = inject(TestSuiteService);
  private testCaseService = inject(TestCaseService);
  private route = inject(ActivatedRoute);

  suiteName: string = '';
  suiteDescription: string = '';
  selectedModuleId: string = '';
  mode = signal<'list' | 'add' | 'edit'>('list');
  selectedSuiteId = signal<string>('');
  selectedTestCases = signal<string[]>([]);
  currentProductId = signal<string>('');
  pendingDeleteId = signal<string | null>(null);
  isConfirmAlert = signal<boolean>(false);

  alertMessage = signal<string | null>(null);
  alertType = signal<'success' | 'error' | null>(null);

  testSuites$ = this.testSuiteService.getTestSuites(this.currentProductId());
  modules$ = this.testCaseService.getModulesByProduct(this.currentProductId());
  availableTestCases$ = this.testCaseService.getTestCasesByModule(this.selectedModuleId);
  suiteTestCases$ = this.testSuiteService.getTestCasesForSuite(this.selectedSuiteId());

  constructor() {
    this.route.queryParamMap.subscribe(params => {
      const productId = params.get('productId');
      if (productId) {
        this.currentProductId.set(productId);
      }
    });
  }

  showAlertMessage(message: string, type: 'success' | 'error') {
    this.alertMessage.set(message);
    this.alertType.set(type);
    setTimeout(() => {
      this.alertMessage.set(null);
      this.alertType.set(null);
    }, 3000);
  }

  async saveTestSuite(): Promise<void> {
    if (!this.suiteName.trim()) {
      this.showAlertMessage('Test suite name is required', 'error');
      return;
    }

    if (!this.currentProductId()) {
      this.showAlertMessage('Product ID is required', 'error');
      return;
    }

    try {
      if (this.mode() === 'add') {
        const newSuite = await this.testSuiteService.createTestSuite(
          this.currentProductId(),
          {
            name: this.suiteName,
            description: this.suiteDescription,
            isActive: true
          }
        ).toPromise();

        if (newSuite?.id && this.selectedTestCases().length > 0) {
          await this.testSuiteService.assignTestCasesToSuite(
            newSuite.id,
            { testCaseIds: this.selectedTestCases() }
          ).toPromise();
        }

        this.showAlertMessage('Test suite created successfully', 'success');
      } else if (this.mode() === 'edit') {
        const suiteId = this.selectedSuiteId();
        await this.testSuiteService.updateTestSuite(
          this.currentProductId(),
          suiteId,
          {
            name: this.suiteName,
            description: this.suiteDescription,
            isActive: true
          }
        ).toPromise();

        if (this.selectedTestCases().length > 0) {
          await this.testSuiteService.assignTestCasesToSuite(
            suiteId,
            { testCaseIds: this.selectedTestCases() }
          ).toPromise();
        }

        this.showAlertMessage('Test suite updated successfully', 'success');
      }

      this.cancelEdit();
    } catch (error) {
      this.showAlertMessage('Failed to save test suite', 'error');
      console.error('Save error:', error);
    }
  }

  async handleConfirmDelete(): Promise<void> {
    const suiteId = this.pendingDeleteId();
    if (!suiteId) return;

    try {
      await this.testSuiteService.deleteTestSuite(this.currentProductId(), suiteId).toPromise();
      this.showAlertMessage('Test suite deleted successfully', 'success');
    } catch (error) {
      this.showAlertMessage('Failed to delete test suite', 'error');
      console.error('Delete error:', error);
    } finally {
      this.pendingDeleteId.set(null);
      this.isConfirmAlert.set(false);
    }
  }

  cancelEdit() {
    this.mode.set('list');
    this.selectedSuiteId.set('');
    this.suiteName = '';
    this.suiteDescription = '';
    this.selectedTestCases.set([]);
  }
}