import React, { useMemo } from 'react';
import { View, Text, Image, ScrollView } from '@tarojs/components';
import { useFavoritesStore } from '@/store/favorites';
import { restaurants } from '@/data';
import styles from './index.module.scss';

const menuItems = [
  { id: 'm1', icon: '📍', title: '我的足迹' },
  { id: 'm2', icon: '⭐', title: '我的评价' },
  { id: 'm3', icon: '🔔', title: '消息通知' },
  { id: 'm4', icon: '⚙️', title: '设置' }
];

const MinePage: React.FC = () => {
  const { ids } = useFavoritesStore();

  const stats = useMemo(() => {
    return [
      { label: '收藏', value: ids.length },
      { label: '足迹', value: 12 },
      { label: '评价', value: 4 }
    ];
  }, [ids]);

  return (
    <ScrollView
      className={styles.page}
      scrollY
      enableBackToTop
    >
      <View className={styles.header}>
        <View className={styles.profile}>
          <Image
            className={styles.avatar}
            src="https://picsum.photos/id/64/200/200"
            mode="aspectFill"
          />
          <View className={styles.info}>
            <Text className={styles.nickname}>轻食探索家</Text>
            <Text className={styles.bio}>健康饮食，从轻食开始 🥗</Text>
          </View>
        </View>

        <View className={styles.stats}>
          {stats.map((item) => (
            <View key={item.label} className={styles.statItem}>
              <Text className={styles.statValue}>{item.value}</Text>
              <Text className={styles.statLabel}>{item.label}</Text>
            </View>
          ))}
        </View>
      </View>

      <View className={styles.section}>
        <Text className={styles.sectionTitle}>常用功能</Text>
        <View className={styles.menu}>
          {menuItems.map((item) => (
            <View key={item.id} className={styles.menuItem}>
              <Text className={styles.menuIcon}>{item.icon}</Text>
              <Text className={styles.menuTitle}>{item.title}</Text>
              <Text className={styles.menuArrow}>›</Text>
            </View>
          ))}
        </View>
      </View>

      <View className={styles.section}>
        <Text className={styles.sectionTitle}>今日推荐</Text>
        <View className={styles.recommendCard}>
          <Image
            className={styles.recommendCover}
            src={restaurants[0].cover}
            mode="aspectFill"
          />
          <View className={styles.recommendContent}>
            <Text className={styles.recommendName}>{restaurants[0].name}</Text>
            <Text className={styles.recommendDesc}>{restaurants[0].description}</Text>
          </View>
        </View>
      </View>

      <View className={styles.safeBottom} />
    </ScrollView>
  );
};

export default MinePage;
