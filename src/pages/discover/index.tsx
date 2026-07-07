import React from 'react';
import { View, Text, ScrollView } from '@tarojs/components';
import PostCard from '@/components/PostCard';
import { posts } from '@/data';
import styles from './index.module.scss';

const DiscoverPage: React.FC = () => {
  return (
    <ScrollView
      className={styles.page}
      scrollY
      enableBackToTop
      refresherEnabled
      refresherDefaultStyle="black"
    >
      <View className={styles.header}>
        <Text className={styles.title}>发现好味</Text>
        <Text className={styles.subtitle}>看看大家都在探什么店</Text>
      </View>

      <View className={styles.list}>
        {posts.map((item) => (
          <PostCard key={item.id} data={item} />
        ))}
      </View>

      <View className={styles.footer}>
        <Text className={styles.footerText}>已经到底啦</Text>
      </View>
    </ScrollView>
  );
};

export default DiscoverPage;
