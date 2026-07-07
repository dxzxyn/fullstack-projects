import { Post } from '@/types';

export const posts: Post[] = [
  {
    id: 'p1',
    author: { name: '小绿今天吃什么', avatar: 'https://picsum.photos/id/64/200/200' },
    cover: 'https://picsum.photos/id/292/750/500',
    title: '这家沙拉让我一周吃了三次',
    summary: '绿野轻食的牛油果谷物碗真的绝，酱汁是招牌！',
    likes: 328,
    views: 2104,
    publishedAt: '2026-06-30'
  },
  {
    id: 'p2',
    author: { name: '健身阿凯', avatar: 'https://picsum.photos/id/91/200/200' },
    cover: 'https://picsum.photos/id/312/750/500',
    title: '健身党友好：高蛋白低碳水餐厅实测',
    summary: '轻氧厨房的每一份都标注卡路里，训练后吃很安心。',
    likes: 256,
    views: 1892,
    publishedAt: '2026-06-28'
  },
  {
    id: 'p3',
    author: { name: '甜甜不甜', avatar: 'https://picsum.photos/id/177/200/200' },
    cover: 'https://picsum.photos/id/326/750/500',
    title: '夏天就要喝鲜榨果汁',
    summary: '果昔小站的不加水系列，西瓜薄荷最解暑。',
    likes: 412,
    views: 3201,
    publishedAt: '2026-06-27'
  },
  {
    id: 'p4',
    author: { name: '早午餐爱好者', avatar: 'https://picsum.photos/id/338/200/200' },
    cover: 'https://picsum.photos/id/401/750/500',
    title: '周末 brunch 好去处',
    summary: '麦香舍的全麦三明治配冷萃，开启完美周末。',
    likes: 189,
    views: 1456,
    publishedAt: '2026-06-25'
  },
  {
    id: 'p5',
    author: { name: '森系女孩', avatar: 'https://picsum.photos/id/1027/200/200' },
    cover: 'https://picsum.photos/id/431/750/500',
    title: '798 里的隐世轻食花园',
    summary: '慢食花园的季节菜单太美了，环境也超出片。',
    likes: 567,
    views: 4102,
    publishedAt: '2026-06-22'
  },
  {
    id: 'p6',
    author: { name: '减脂日记', avatar: 'https://picsum.photos/id/64/200/200' },
    cover: 'https://picsum.photos/id/625/750/500',
    title: '低脂海鲜沙拉测评',
    summary: '蔚蓝碗的虾仁藜麦沙拉，清爽不腻，减脂期友好。',
    likes: 298,
    views: 2300,
    publishedAt: '2026-06-20'
  }
];
