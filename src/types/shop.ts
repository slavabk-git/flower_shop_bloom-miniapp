export type ProductCategory = 'signature' | 'seasonal' | 'roses' | 'gifts';

export type Product = {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  description: string;
  image: string;
  badge?: string;
  active?: boolean;
  popular?: boolean;
  sortOrder?: number;
};

export type CartItem = {
  product: Product;
  quantity: number;
};

export type CheckoutForm = {
  name: string;
  phone: string;
  address: string;
  deliveryDate: string;
  deliveryWindow: string;
};
