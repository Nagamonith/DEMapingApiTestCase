// Updated import-excel.component.ts
import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import * as XLSX from 'xlsx';
import { Router } from '@angular/router';
import { ProductService } from 'src/app/shared/services/product.service';

@Component({
  selector: 'app-import-excel',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './import-excel.component.html',
  styleUrls: ['./import-excel.component.css']
})
export class ImportExcelComponent {
  fileName = signal<string>('');
  sheetNames = signal<string[]>([]);
  sheetData = signal<Record<string, any[]> | null>(null);
  isLoading = signal<boolean>(false);
  errorMessage = signal<string>('');
  currentProduct = signal<{ id: string, name: string } | null>(null);

  private router = inject(Router);
  private productService = inject(ProductService);

  constructor() {
    const navigation = this.router.getCurrentNavigation();
    const state = navigation?.extras.state as { productId: string, productName: string };

    if (state) {
      this.currentProduct.set({
        id: state.productId,
        name: state.productName
      });
    }
  }

  // Rest of the file handling methods remain the same
  // Only the saveData method needs to be updated:

  async saveData() {
    if (!this.sheetData()) {
      this.errorMessage.set('No data to save');
      return;
    }

    this.isLoading.set(true);
    try {
      // Here you would implement actual API calls to save the data
      // For example:
      // const response = await this.testCaseService.importTestCases(this.sheetData());
      console.log('Final sheet data:', this.sheetData());
      this.errorMessage.set('');
      alert('Data would be saved to API here (check console)');
    } catch (error) {
      this.errorMessage.set('Failed to save data to API');
      console.error('Save error:', error);
    } finally {
      this.isLoading.set(false);
    }
  }
}