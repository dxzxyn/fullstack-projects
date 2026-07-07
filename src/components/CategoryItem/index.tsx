import React from 'react';
import { View, Text } from '@tarojs/components';
import { Category } from '@/types';
import styles from './index.module.scss';

interface CategoryItemProps {
  data: Category;
  onClick?: (category: Category) => void;
}

const CategoryItem: React.FC<CategoryItemProps> = ({ data, onClick }) => {
  const handleClick = () => {
    onClick?.(data);
  };

  return (
    <View className={styles.item} onClick={handleClick}>
      <View className={styles.iconWrap}>
        <Text className={styles.icon}>{data.icon}</Text>
      </View>
      <Text className={styles.name}>{data.name}</Text>
    </View>
  );
};

export default CategoryItem;
