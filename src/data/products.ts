import type { Product } from '@/src/types/shop';

export const products: Product[] = [
  {
    id: 'bloom-nezhnost',
    name: 'Нежность',
    category: 'signature',
    price: 2990,
    description: 'Кремовые и розовые розы в светлой упаковке для теплого повода.',
    image: 'https://images.unsplash.com/photo-1520763185298-1b434c919102?auto=format&fit=crop&w=900&q=88',
    badge: 'хит',
    popular: true
  },
  {
    id: 'bloom-vozdushnyy',
    name: 'Воздушный',
    category: 'signature',
    price: 3590,
    description: 'Легкая композиция из роз, зелени и сезонных акцентов.',
    image: 'https://images.unsplash.com/photo-1561181286-d3fee7d55364?auto=format&fit=crop&w=900&q=88',
    popular: true
  },
  {
    id: 'bloom-romantika',
    name: 'Романтика',
    category: 'roses',
    price: 2790,
    description: 'Нежный букет в розовой упаковке для свидания или признания.',
    image: '/assets/product-romantika.webp',
    badge: 'популярно',
    popular: true
  },
  {
    id: 'bloom-pionovyy-son',
    name: 'Пионовый сон',
    category: 'seasonal',
    price: 4890,
    description: 'Пышные пионы и ранункулюсы в мягкой пастельной гамме.',
    image: '/assets/product-pionovy-son.webp'
  },
  {
    id: 'bloom-utro-v-sadu',
    name: 'Утро в саду',
    category: 'seasonal',
    price: 4290,
    description: 'Садовая композиция с эвкалиптом, кустовыми розами и сухоцветами.',
    image: 'https://images.unsplash.com/photo-1518895949257-7621c3c786d7?auto=format&fit=crop&w=900&q=88'
  },
  {
    id: 'bloom-kremovyj',
    name: 'Бордовые розы',
    category: 'roses',
    price: 5490,
    description: 'Глубокие бордовые розы с бархатными лепестками и фирменной упаковкой Bloom.',
    image: '/assets/product-burgundy-roses.webp'
  },
  {
    id: 'bloom-saharnoe-oblako',
    name: 'Сахарное облако',
    category: 'signature',
    price: 6190,
    description: 'Объемный авторский букет в бело-розовой палитре.',
    image: 'https://images.unsplash.com/photo-1563241527-3004b7be0ffd?auto=format&fit=crop&w=900&q=88',
    badge: 'новинка'
  },
  {
    id: 'bloom-florist-choice',
    name: 'Выбор флориста',
    category: 'signature',
    price: 3990,
    description: 'Флорист собирает букет из свежих цветов дня под ваш повод.',
    image: 'https://images.unsplash.com/photo-1525310072745-f49212b5ac6d?auto=format&fit=crop&w=900&q=88'
  },
  {
    id: 'bloom-box-mini',
    name: 'Bloom Box',
    category: 'gifts',
    price: 3290,
    description: 'Аккуратная цветочная коробка с открыткой для быстрой доставки.',
    image: '/assets/product-bloom-box.webp'
  },
  {
    id: 'bloom-premium-set',
    name: 'Premium Set',
    category: 'gifts',
    price: 7900,
    description: 'Букет, открытка и подарочная упаковка в стиле дорогого бутика.',
    image: '/assets/product-premium-set.webp',
    badge: 'подарок'
  }
];
