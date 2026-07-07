import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  Swiper,
  SwiperItem,
  Input
} from '@tarojs/components';
import RestaurantCard from '@/components/RestaurantCard';
import CategoryItem from '@/components/CategoryItem';
import { restaurants, categories } from '@/data';
import { Category } from '@/types';
import styles from './index.module.scss';

const banners = [
  { id: 'b1', image: 'https://picsum.photos/id/292/750/400', title: '夏日轻食季' },
  { id: 'b2', image: 'https://picsum.photos/id/431/750/400', title: '有机餐厅精选' },
  { id: 'b3', image: 'https://picsum.photos/id/326/750/400', title: '鲜榨果汁测评' }
];

const HomePage: React.FC = () => {
  const [keyword, setKeyword] = useState('');
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const filteredRestaurants = useMemo(() => {
    let result = restaurants;
    if (activeCategory) {
      const categoryName = categories.find((c) => c.id === activeCategory)?.name;
      if (categoryName) {
        result = result.filter((item) => item.tags.includes(categoryName));
      }
    }
    if (keyword.trim()) {
      const lower = keyword.toLowerCase();
      result = result.filter(
        (item) =>
          item.name.toLowerCase().includes(lower) ||
          item.tags.some((tag) => tag.includes(keyword))
      );
    }
    return result;
  }, [keyword, activeCategory]);

  const handleCategoryClick = (category: Category) => {
    setActiveCategory((prev) => (prev === category.id ? null : category.id));
    console.log('[Home] category selected', category.id);
  };

  const handleSearch = () => {
    console.log('[Home] search', keyword);
  };

  return (
    <ScrollView
      className={styles.page}
      scrollY
      enableBackToTop
      refresherEnabled
      refresherDefaultStyle="black"
    >
      {/* Header */}
      <View className={styles.header}>
        <View className={styles.location}>
          <Text className={styles.locationIcon}>📍</Text>
          <Text className={styles.locationText}>北京市朝阳区</Text>
        </View>
        <View className={styles.searchBar}>
          <Text className={styles.searchIcon}>🔍</Text>
          <Input
            className={styles.searchInput}
            placeholder="搜索餐厅、菜品或标签"
            value={keyword}
            onInput={(e) => setKeyword(e.detail.value)}
            onConfirm={handleSearch}
            confirmType="search"
          />
        </View>
      </View>

      {/* Banner */}
      <Swiper
        className={styles.banner}
        indicatorColor="rgba(255,255,255,0.5)"
        indicatorActiveColor="#ffffff"
        circular
        autoplay
        interval={4000}
      >
        {banners.map((item) => (
          <SwiperItem key={item.id}>
            <View
              className={styles.bannerItem}
              style={{ backgroundImage: `url(${item.image})` }}
            >
              <Text className={styles.bannerTitle}>{item.title}</Text>
            </View>
          </SwiperItem>
        ))}
      </Swiper>

      {/* Categories */}
      <View className={styles.section}>
        <View className={styles.sectionHeader}>
          <Text className={styles.sectionTitle}>分类探索</Text>
          <Text className={styles.sectionMore}>全部 ›</Text>
        </View>
        <ScrollView className={styles.categoryScroll} scrollX>
          <View className={styles.categoryList}>
            {categories.map((item) => (
              <View
                key={item.id}
                className={styles.categoryWrap}
                onClick={() => handleCategoryClick(item)}
              >
                <CategoryItem data={item} />
                {activeCategory === item.id && (
                  <View className={styles.categoryActive} />
                )}
              </View>
            ))}
          </View>
        </ScrollView>
      </View>

      {/* Recommendations */}
      <View className={styles.section}>
        <View className={styles.sectionHeader}>
          <Text className={styles.sectionTitle}>附近推荐</Text>
          <Text className={styles.sectionMore}>更多 ›</Text>
        </View>
        {filteredRestaurants.length > 0 ? (
          <View className={styles.restaurantList}>
            {filteredRestaurants.map((item) => (
              <RestaurantCard key={item.id} data={item} />
            ))}
          </View>
        ) : (
          <View className={styles.emptyHint}>
            <Text className={styles.emptyHintText}>没有找到相关餐厅</Text>
          </View>
        )}
      </View>

      <View className={styles.safeBottom} />
    </ScrollView>
  );
};

export default HomePage;
