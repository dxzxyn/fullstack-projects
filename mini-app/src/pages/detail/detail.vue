<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { getRestaurantDetail } from '@/api/restaurant'
import { addFavorite, getMyFavorite, removeFavorite } from '@/api/favorite'
import { getUserId } from '@/utils/user'
import type { Restaurant, FavoriteType } from '@/types/restaurant'
import { FAVORITE_CONFIG } from '@/config'

// ===== 状态 =====
const restaurantId = ref('')
const restaurant = ref<Restaurant | null>(null)
const loading = ref(true)
const errorMsg = ref('')

// 本地收藏状态（后续接入后端 API）
const favoriteType = ref<FavoriteType | null>(null)

// 收藏选项列表（避免小程序中 v-for 直接遍历对象）
const favoriteList = computed(() => [
  { key: 'treasure' as FavoriteType, ...FAVORITE_CONFIG.treasure },
  { key: 'pass' as FavoriteType, ...FAVORITE_CONFIG.pass },
  { key: 'want' as FavoriteType, ...FAVORITE_CONFIG.want },
])

// ===== 方法 =====
onLoad((options: any) => {
  if (options?.id) {
    restaurantId.value = options.id
    fetchDetail()
  } else {
    errorMsg.value = '缺少餐厅 ID'
    loading.value = false
  }
})

async function fetchDetail() {
  if (!restaurantId.value) return

  loading.value = true
  errorMsg.value = ''

  try {
    const [res, favorite] = await Promise.all([
      getRestaurantDetail(restaurantId.value),
      getMyFavorite(getUserId(), restaurantId.value),
    ])
    restaurant.value = res
    favoriteType.value = favorite?.type || null
    uni.setNavigationBarTitle({ title: res.name })
  } catch (error: any) {
    errorMsg.value = error.message || '加载餐厅详情失败'
  } finally {
    loading.value = false
  }
}

async function setFavorite(type: FavoriteType) {
  const userId = getUserId()

  if (favoriteType.value === type) {
    // 取消收藏
    try {
      await removeFavorite(userId, restaurantId.value)
      favoriteType.value = null
      uni.showToast({ title: '已取消收藏', icon: 'none' })
    } catch {
      uni.showToast({ title: '取消收藏失败', icon: 'none' })
    }
    return
  }

  // 添加/切换收藏
  try {
    await addFavorite(userId, restaurantId.value, type)
    favoriteType.value = type
    uni.showToast({ title: `已加入${FAVORITE_CONFIG[type].label}`, icon: 'none' })
  } catch {
    uni.showToast({ title: '收藏失败', icon: 'none' })
  }
}

function goBack() {
  uni.navigateBack()
}

function goToFoodLog() {
  if (!restaurantId.value) return
  // 食记页是 tabBar 页面，不能用 navigateTo，需要通过 storage 传递参数
  uni.setStorageSync('__pending_foodlog_restaurant_id__', restaurantId.value)
  uni.switchTab({
    url: '/pages/foodlog/foodlog',
  })
}

function openMap() {
  if (!restaurant.value?.lat || !restaurant.value?.lng) {
    uni.showToast({ title: '暂无位置信息', icon: 'none' })
    return
  }
  uni.openLocation({
    latitude: restaurant.value.lat,
    longitude: restaurant.value.lng,
    name: restaurant.value.name,
    address: restaurant.value.address,
  })
}

function formatPrice(min: number, max: number) {
  return `¥${min}${max > min ? `~¥${max}` : ''}/人`
}

function formatTags(tags: string[]) {
  return tags.join(' · ')
}
</script>

<template>
  <view class="detail-page">
    <!-- 加载状态 -->
    <view v-if="loading" class="status-wrap">
      <up-loading-icon mode="circle" />
      <text class="status-text">正在加载餐厅信息...</text>
    </view>

    <!-- 错误状态 -->
    <view v-else-if="errorMsg" class="status-wrap">
      <up-icon name="warning" size="80" color="#ff6b6b" />
      <text class="status-text">{{ errorMsg }}</text>
      <up-button type="primary" size="small" text="重新加载" @click="fetchDetail" />
    </view>

    <!-- 详情内容 -->
    <view v-else-if="restaurant" class="detail-content">
      <!-- 顶部封面区 -->
      <view class="cover-section">
        <image
          v-if="restaurant.cover"
          class="cover"
          :src="restaurant.cover"
          mode="aspectFill"
        />
        <view v-else class="cover-placeholder">
          <up-icon name="photo" size="80" color="#bbb" />
          <text class="placeholder-text">暂无图片</text>
        </view>
        <view class="cover-mask" />
        <view class="cover-info">
          <text class="cover-name">{{ restaurant.name }}</text>
          <view class="cover-meta">
            <up-rate :value="restaurant.rating" size="14" readonly allow-half />
            <text class="rating-text">{{ restaurant.rating.toFixed(1) }}</text>
            <text class="divider">|</text>
            <text class="health-score">健康分 {{ restaurant.healthScore }}</text>
          </view>
        </view>
      </view>

      <!-- 基础信息 -->
      <view class="info-card">
        <view class="info-row">
          <up-icon name="map" size="16" color="#666" />
          <view class="info-text">
            <text class="info-label">地址</text>
            <text class="info-value">{{ restaurant.district }} {{ restaurant.address }}</text>
          </view>
          <up-button
            v-if="restaurant.lat && restaurant.lng"
            type="success"
            size="mini"
            text="导航"
            @click="openMap"
          />
        </view>

        <view class="info-row">
          <up-icon name="tags" size="16" color="#666" />
          <view class="info-text">
            <text class="info-label">类型</text>
            <text class="info-value">{{ restaurant.type }}</text>
          </view>
        </view>

        <view class="info-row">
          <up-icon name="rmb-circle" size="16" color="#666" />
          <view class="info-text">
            <text class="info-label">人均</text>
            <text class="info-value">{{ formatPrice(restaurant.priceMin, restaurant.priceMax) }}</text>
          </view>
        </view>

        <view class="info-row">
          <up-icon name="info-circle" size="16" color="#666" />
          <view class="info-text">
            <text class="info-label">状态</text>
            <text class="info-value" :class="{ verified: restaurant.isVerified }">
              {{ restaurant.isVerified ? '已验证' : restaurant.status }}
            </text>
          </view>
        </view>
      </view>

      <!-- 标签 -->
      <view class="section-card">
        <view class="section-title">健康标签</view>
        <view class="tag-list">
          <text v-for="tag in restaurant.tags" :key="tag" class="tag-item">{{ tag }}</text>
        </view>
      </view>

      <!-- 餐厅介绍 -->
      <view v-if="restaurant.description" class="section-card">
        <view class="section-title">店铺介绍</view>
        <text class="description">{{ restaurant.description }}</text>
      </view>

      <!-- 招牌菜品 -->
      <view v-if="restaurant.signatureDishes.length > 0" class="section-card">
        <view class="section-title">招牌菜品</view>
        <view class="dish-list">
          <view
            v-for="(dish, index) in restaurant.signatureDishes"
            :key="index"
            class="dish-item"
          >
            <view class="dish-index">{{ index + 1 }}</view>
            <text class="dish-name">{{ dish }}</text>
          </view>
        </view>
      </view>

      <!-- 写食记入口 -->
      <view class="section-card">
        <view class="section-title">食记</view>
        <view class="food-log-entry" @click="goToFoodLog">
          <text class="food-log-icon">📝</text>
          <text class="food-log-text">写食记</text>
          <text class="food-log-arrow">›</text>
        </view>
      </view>

      <!-- 收藏操作 -->
      <view class="section-card">
        <view class="section-title">收藏这家</view>
        <view class="favorite-list">
          <view
            v-for="item in favoriteList"
            :key="item.key"
            class="favorite-item"
            :class="{ active: favoriteType === item.key }"
            :style="{
              color: favoriteType === item.key ? '#ffffff' : item.color,
              backgroundColor: favoriteType === item.key ? item.color : '#f5f5f5',
            }"
            @click="setFavorite(item.key)"
          >
            <up-icon :name="item.icon" size="18" :color="favoriteType === item.key ? '#ffffff' : item.color" />
            <text class="favorite-text">{{ item.label }}</text>
          </view>
        </view>
      </view>

      <!-- 底部占位 -->
      <view class="bottom-space" />
    </view>
  </view>
</template>

<style lang="scss" scoped>
.detail-page {
  min-height: 100vh;
  background-color: #f5f5f5;
}

.status-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 120rpx 40rpx;
}

.status-text {
  font-size: 26rpx;
  color: #999;
  margin-top: 20rpx;
  margin-bottom: 24rpx;
}

.cover-section {
  position: relative;
  width: 100%;
  height: 400rpx;
  overflow: hidden;
}

.cover {
  width: 100%;
  height: 100%;
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #e8e8e8 0%, #d0d0d0 100%);
}

.placeholder-text {
  font-size: 28rpx;
  color: #999;
  margin-top: 16rpx;
}

.cover-mask {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 160rpx;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.6), transparent);
}

.cover-info {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 30rpx;
  color: #ffffff;
}

.cover-name {
  font-size: 40rpx;
  font-weight: 700;
  display: block;
  margin-bottom: 12rpx;
}

.cover-meta {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.rating-text {
  font-size: 26rpx;
  color: #ffcc00;
}

.divider {
  color: rgba(255, 255, 255, 0.6);
}

.health-score {
  font-size: 24rpx;
  color: #a5d6a7;
}

.info-card,
.section-card {
  background-color: #ffffff;
  border-radius: 16rpx;
  margin: 20rpx 24rpx;
  padding: 24rpx;
}

.info-row {
  display: flex;
  align-items: flex-start;
  padding: 16rpx 0;
  border-bottom: 1rpx solid #f5f5f5;
}

.info-row:last-child {
  border-bottom: none;
}

.info-text {
  flex: 1;
  margin-left: 16rpx;
  display: flex;
  flex-direction: column;
}

.info-label {
  font-size: 22rpx;
  color: #999;
  margin-bottom: 4rpx;
}

.info-value {
  font-size: 28rpx;
  color: #333;
  line-height: 1.4;
}

.info-value.verified {
  color: #4caf50;
  font-weight: 600;
}

.section-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
  margin-bottom: 20rpx;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.tag-item {
  font-size: 24rpx;
  color: #4caf50;
  background-color: #e8f5e9;
  padding: 10rpx 20rpx;
  border-radius: 8rpx;
}

.description {
  font-size: 26rpx;
  color: #666;
  line-height: 1.8;
}

.dish-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.dish-item {
  display: flex;
  align-items: center;
  background-color: #f9f9f9;
  padding: 16rpx 20rpx;
  border-radius: 12rpx;
}

.dish-index {
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  background-color: #4caf50;
  color: #ffffff;
  font-size: 22rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 16rpx;
}

.dish-name {
  font-size: 28rpx;
  color: #333;
}

.favorite-list {
  display: flex;
  gap: 20rpx;
}

.favorite-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24rpx 0;
  border-radius: 16rpx;
  transition: all 0.2s;
}

.favorite-text {
  font-size: 24rpx;
  margin-top: 8rpx;
}

.food-log-entry {
  display: flex;
  align-items: center;
  padding: 24rpx;
  background-color: #4caf50;
  border-radius: 12rpx;
  color: #ffffff;
}

.food-log-icon {
  font-size: 32rpx;
  margin-right: 16rpx;
}

.food-log-text {
  flex: 1;
  font-size: 30rpx;
  font-weight: 600;
}

.food-log-arrow {
  font-size: 36rpx;
  opacity: 0.8;
}

.bottom-space {
  height: 40rpx;
}
</style>
