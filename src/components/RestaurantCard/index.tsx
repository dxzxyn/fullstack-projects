import React from 'react';
import { View, Text, Image, ITouchEvent } from '@tarojs/components';
import Taro from '@tarojs/taro';
import classnames from 'classnames';
import { Restaurant } from '@/types';
import { useFavoritesStore } from '@/store/favorites';
import styles from './index.module.scss';

interface RestaurantCardProps {
  data: Restaurant;
  layout?: 'horizontal' | 'vertical';
}

const RestaurantCard: React.FC<RestaurantCardProps> = ({ data, layout = 'horizontal' }) => {
  const { toggle, isFavorite } = useFavoritesStore();
  const favorite = isFavorite(data.id);

  const handleClick = () => {
    Taro.navigateTo({ url: `/pages/detail/index?id=${data.id}` });
  };

  const handleFavorite = (e: ITouchEvent) => {
    e.stopPropagation();
    toggle(data.id);
  };

  if (layout === 'vertical') {
    return (
      <View className={styles.cardVertical} onClick={handleClick}>
        <Image className={styles.coverVertical} src={data.cover} mode="aspectFill" lazyLoad />
        <View className={styles.contentVertical}>
          <Text className={styles.nameVertical}>{data.name}</Text>
          <View className={styles.metaVertical}>
            <Text className={styles.rating}>{data.rating} 分</Text>
            <Text className={styles.divider}>·</Text>
            <Text className={styles.price}>¥{data.price}/人</Text>
          </View>
          <View className={styles.tagsVertical}>
            {data.tags.slice(0, 2).map((tag) => (
              <Text key={tag} className={styles.tag}>{tag}</Text>
            ))}
          </View>
        </View>
        <View
          className={classnames(styles.favoriteBtn, favorite && styles.favoriteActive)}
          onClick={handleFavorite}
        >
          <Text className={styles.favoriteIcon}>{favorite ? '♥' : '♡'}</Text>
        </View>
      </View>
    );
  }

  return (
    <View className={styles.card} onClick={handleClick}>
      <Image className={styles.cover} src={data.cover} mode="aspectFill" lazyLoad />
      <View className={styles.content}>
        <View className={styles.header}>
          <Text className={styles.name}>{data.name}</Text>
          <View
            className={classnames(styles.favoriteBtn, favorite && styles.favoriteActive)}
            onClick={handleFavorite}
          >
            <Text className={styles.favoriteIcon}>{favorite ? '♥' : '♡'}</Text>
          </View>
        </View>
        <View className={styles.meta}>
          <Text className={styles.rating}>{data.rating} 分</Text>
          <Text className={styles.divider}>·</Text>
          <Text className={styles.price}>¥{data.price}/人</Text>
          <Text className={styles.divider}>·</Text>
          <Text className={styles.distance}>{data.distance}</Text>
        </View>
        <View className={styles.tags}>
          {data.tags.map((tag) => (
            <Text key={tag} className={styles.tag}>{tag}</Text>
          ))}
        </View>
        <Text className={styles.desc}>{data.description}</Text>
      </View>
    </View>
  );
};

export default RestaurantCard;
