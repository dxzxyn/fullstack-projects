export interface Category {
  id: string;
  name: string;
  icon: string;
}

export interface Restaurant {
  id: string;
  name: string;
  cover: string;
  rating: number;
  price: number;
  tags: string[];
  distance: string;
  address: string;
  description: string;
}

export interface Post {
  id: string;
  author: {
    name: string;
    avatar: string;
  };
  cover: string;
  title: string;
  summary: string;
  likes: number;
  views: number;
  publishedAt: string;
}
