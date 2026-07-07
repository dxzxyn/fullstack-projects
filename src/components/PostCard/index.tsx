import React from 'react';
import { View, Text, Image } from '@tarojs/components';
import dayjs from 'dayjs';
import { Post } from '@/types';
import styles from './index.module.scss';

interface PostCardProps {
  data: Post;
}

const formatNumber = (num: number): string => {
  if (num >= 10000) {
    return (num / 10000).toFixed(1) + 'w';
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1) + 'k';
  }
  return String(num);
};

const PostCard: React.FC<PostCardProps> = ({ data }) => {
  return (
    <View className={styles.card}>
      <Image className={styles.cover} src={data.cover} mode="aspectFill" lazyLoad />
      <View className={styles.content}>
        <Text className={styles.title}>{data.title}</Text>
        <Text className={styles.summary}>{data.summary}</Text>
        <View className={styles.footer}>
          <View className={styles.author}>
            <Image className={styles.avatar} src={data.author.avatar} mode="aspectFill" />
            <Text className={styles.authorName}>{data.author.name}</Text>
          </View>
          <View className={styles.stats}>
            <Text className={styles.stat}>♥ {formatNumber(data.likes)}</Text>
            <Text className={styles.stat}>👁 {formatNumber(data.views)}</Text>
          </View>
        </View>
        <Text className={styles.time}>{dayjs(data.publishedAt).format('MM-DD')}</Text>
      </View>
    </View>
  );
};

export default PostCard;
