// product.model.ts
export interface Product {
  id: string;
  name: string;
  description: string;
  createdAt: Date;
  isActive: boolean;
  versionCount?: number;
  moduleCount?: number;
}

export interface CreateProductRequest {
  name: string;
  description?: string;
  isActive: boolean;
}

export interface UpdateProductRequest {
  name: string;
  description?: string;
  isActive?: boolean;
}

export interface IdResponse {
  id: string;
}

export interface ProductVersionRequest {
  version: string;
  isActive: boolean;
}

export interface ProductVersionResponse {
  id: string;
  version: string;
  isActive: boolean;
  createdAt: Date;
}