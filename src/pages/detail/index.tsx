import React from 'react';
import { View, Text } from '@tarojs/components';
import styles from './index.module.scss';

const DetailPage: React.FC = () => {
  return (
    <View className={styles.page}>
      <Text className={styles.icon}>🍽️</Text>
      <Text className={styles.title}>餐厅详情</Text>
      <Text className={styles.hint}>功能正在开发中，敬请期待…</Text>
    </View>
  );
};

export default DetailPage;
