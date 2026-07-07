import React, { useMemo } from 'react';
import { View, Text, ScrollView } from '@tarojs/components';
import RestaurantCard from '@/components/RestaurantCard';
import EmptyState from '@/components/EmptyState';
import { restaurants } from '@/data';
import { useFavoritesStore } from '@/store/favorites';
import styles from './index.module.scss';

const FavoritesPage: React.FC = () => {
  const { ids } = useFavoritesStore();

  const favoriteRestaurants = useMemo(() => {
    return restaurants.filter((item) => ids.includes(item.id));
  }, [ids]);

  return (
    <ScrollView
      className={styles.page}
      scrollY
      enableBackToTop
      refresherEnabled
      refresherDefaultStyle="black"
    >
      <View className={styles.header}>
        <Text className={styles.title}>我的收藏</Text>
        <Text className={styles.count}>共 {favoriteRestaurants.length} 家</Text>
      </View>

      {favoriteRestaurants.length > 0 ? (
        <View className={styles.grid}>
          {favoriteRestaurants.map((item) => (
            <View key={item.id} className={styles.gridItem}>
              <RestaurantCard data={item} layout="vertical" />
            </View>
          ))}
        </View>
      ) : (
        <EmptyState
          title="还没有收藏"
          description="在首页找到喜欢的餐厅，点击爱心收藏吧"
        />
      )}

      <View className={styles.safeBottom} />
    </ScrollView>
  );
};

export default FavoritesPage;
