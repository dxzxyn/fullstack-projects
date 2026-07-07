import React from 'react';
import { View, Text } from '@tarojs/components';
import styles from './index.module.scss';

interface EmptyStateProps {
  title?: string;
  description?: string;
}

const EmptyState: React.FC<EmptyStateProps> = ({
  title = '暂无内容',
  description = '去看看其他精彩内容吧'
}) => {
  return (
    <View className={styles.empty}>
      <View className={styles.iconWrap}>
        <Text className={styles.icon}>🍃</Text>
      </View>
      <Text className={styles.title}>{title}</Text>
      <Text className={styles.description}>{description}</Text>
    </View>
  );
};

export default EmptyState;
