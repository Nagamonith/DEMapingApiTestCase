import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProductService } from 'src/app/shared/services/product.service';
import { ModuleService } from 'src/app/shared/services/module.service';
import { Product, CreateProductRequest } from 'src/app/shared/modles/product.model';
import { ProductModule, CreateModuleRequest } from 'src/app/shared/modles/module.model';
import { faPlus, faCube, faCodeBranch, faList, faCheck, faTimes, faSave, faEdit, faTrash, faBoxOpen } from '@fortawesome/free-solid-svg-icons';
import { AlertComponent } from "src/app/shared/alert/alert.component";
import { catchError, of } from 'rxjs';

@Component({
  selector: 'app-extra-adds',
  standalone: true,
  imports: [CommonModule, FormsModule, AlertComponent],
  templateUrl: './extra-adds.component.html',
  styleUrls: ['./extra-adds.component.css']
})
export class ExtraAddsComponent implements OnInit {
  // Icons
  icons = {
    plus: faPlus,
    cube: faCube,
    codeBranch: faCodeBranch,
    list: faList,
    check: faCheck,
    times: faTimes,
    save: faSave,
    edit: faEdit,
    trash: faTrash,
    boxOpen: faBoxOpen
  };

  // State
  products = signal<Product[]>([]);
  selectedProductId = signal<string>('');
  newProductName = '';
  
  // UI toggles
  showAddProductForm = false;
  showAddModuleForm = false;
  showAddVersionForm = false;
  isLoading = signal(false);
  errorMessage = signal<string | null>(null);

  // Form fields
  newModuleName = '';
  newVersionName = 'v1.0';

  constructor(
    private productService: ProductService,
    private moduleService: ModuleService
  ) {}

  ngOnInit(): void {
    this.loadProducts();
  }

  loadProducts(): void {
    this.isLoading.set(true);
    this.productService.getProducts().pipe(
      catchError(err => {
        this.errorMessage.set('Failed to load products');
        console.error(err);
        return of([]);
      })
    ).subscribe(products => {
      this.products.set(products);
      this.isLoading.set(false);
    });
  }

  addProduct(): void {
    const name = this.newProductName.trim();
    if (!name) {
      this.errorMessage.set('Product name is required');
      return;
    }

    this.isLoading.set(true);
    const productRequest: CreateProductRequest = {
      name: name,
      isActive: true
    };

    this.productService.createProduct(productRequest).pipe(
      catchError(err => {
        this.errorMessage.set('Failed to add product');
        console.error(err);
        return of(null);
      })
    ).subscribe(response => {
      if (response) {
        this.newProductName = '';
        this.showAddProductForm = false;
        this.loadProducts();
        this.errorMessage.set(null);
      }
      this.isLoading.set(false);
    });
  }

  saveProductEdit(product: Product): void {
    const trimmedName = product.name.trim();
    if (!trimmedName) {
      this.errorMessage.set('Product name cannot be empty');
      return;
    }

    this.isLoading.set(true);
    this.productService.updateProduct(product.id, {
      name: trimmedName,
      isActive: product.isActive
    }).pipe(
      catchError(err => {
        this.errorMessage.set('Failed to update product');
        console.error(err);
        return of(null);
      })
    ).subscribe(() => {
      this.isLoading.set(false);
      this.loadProducts();
      this.errorMessage.set(null);
    });
  }

  deleteProduct(productId: string): void {
    if (!confirm('Are you sure you want to delete this product?')) return;

    this.isLoading.set(true);
    this.productService.deleteProduct(productId).pipe(
      catchError(err => {
        this.errorMessage.set('Failed to delete product');
        console.error(err);
        return of(null);
      })
    ).subscribe(() => {
      this.isLoading.set(false);
      this.loadProducts();
      if (this.selectedProductId() === productId) {
        this.selectedProductId.set('');
      }
      this.errorMessage.set(null);
    });
  }

  saveModule(): void {
    const name = this.newModuleName.trim();
    if (!name) {
      this.errorMessage.set('Module name is required');
      return;
    }

    if (!this.selectedProductId()) {
      this.errorMessage.set('Please select a product first');
      return;
    }

    this.isLoading.set(true);
    const moduleRequest: CreateModuleRequest = {
      productId: this.selectedProductId(),
      name: name,
      isActive: true
    };

    this.moduleService.createModule(this.selectedProductId(), moduleRequest).pipe(
      catchError(err => {
        this.errorMessage.set('Failed to add module');
        console.error(err);
        return of(null);
      })
    ).subscribe(response => {
      if (response) {
        this.newModuleName = '';
        this.showAddModuleForm = false;
        this.errorMessage.set(null);
      }
      this.isLoading.set(false);
    });
  }

  addProductVersion(): void {
    const version = this.newVersionName.trim();
    if (!version) {
      this.errorMessage.set('Version name cannot be empty');
      return;
    }

    if (!this.selectedProductId()) {
      this.errorMessage.set('No product selected');
      return;
    }

    this.isLoading.set(true);
    this.moduleService.createModule(this.selectedProductId(), {
      productId: this.selectedProductId(),
      name: `Version ${version}`,
      version: version,
      isActive: true
    }).pipe(
      catchError(err => {
        this.errorMessage.set('Failed to add version');
        console.error(err);
        return of(null);
      })
    ).subscribe(response => {
      if (response) {
        this.newVersionName = 'v1.0';
        this.showAddVersionForm = false;
        this.errorMessage.set(null);
      }
      this.isLoading.set(false);
    });
  }

  getProductName(productId: string): string {
    const product = this.products().find(p => p.id === productId);
    return product?.name || 'Unknown Product';
  }
}