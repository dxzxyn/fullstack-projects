<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { getUserId } from '@/utils/user'
import { getUserProfile, updateUserProfile } from '@/api/user'
import type { UserProfile } from '@/api/user'

const userId = getUserId()
const profile = ref<UserProfile | null>(null)
const loading = ref(false)
const editingNickname = ref(false)
const nicknameInput = ref('')
const editingGoal = ref(false)
const goalInput = ref('')

// 卡路里进度
const calorieProgress = computed(() => {
  if (!profile.value) return 0
  const goal = profile.value.dailyCalorieGoal || 1500
  const current = profile.value.stats.todayCalories || 0
  return Math.min(100, Math.round((current / goal) * 100))
})

const calorieStatus = computed(() => {
  if (!profile.value) return ''
  const goal = profile.value.dailyCalorieGoal || 1500
  const current = profile.value.stats.todayCalories || 0
  if (current === 0) return '今天还没记录热量哦'
  if (current <= goal) return `距目标还有 ${goal - current} kcal`
  return `已超出目标 ${current - goal} kcal`
})

async function loadProfile() {
  loading.value = true
  try {
    profile.value = await getUserProfile(userId)
  } catch (error: any) {
    uni.showToast({ title: error.message || '加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function startEditNickname() {
  if (!profile.value) return
  nicknameInput.value = profile.value.nickname || ''
  editingNickname.value = true
}

async function saveNickname() {
  const value = nicknameInput.value.trim()
  if (value.length > 20) {
    uni.showToast({ title: '昵称不能超过20个字', icon: 'none' })
    return
  }
  try {
    await updateUserProfile(userId, { nickname: value })
    await loadProfile()
    editingNickname.value = false
    uni.showToast({ title: '保存成功', icon: 'success' })
  } catch (error: any) {
    uni.showToast({ title: error.message || '保存失败', icon: 'none' })
  }
}

function startEditGoal() {
  if (!profile.value) return
  goalInput.value = String(profile.value.dailyCalorieGoal || 1500)
  editingGoal.value = true
}

async function saveGoal() {
  const value = parseInt(goalInput.value, 10)
  if (Number.isNaN(value) || value < 800 || value > 5000) {
    uni.showToast({ title: '请输入 800~5000 之间的整数', icon: 'none' })
    return
  }
  try {
    await updateUserProfile(userId, { dailyCalorieGoal: value })
    await loadProfile()
    editingGoal.value = false
    uni.showToast({ title: '保存成功', icon: 'success' })
  } catch (error: any) {
    uni.showToast({ title: error.message || '保存失败', icon: 'none' })
  }
}

function goToFavorites() {
  uni.switchTab({ url: '/pages/treasure/treasure' })
}

function goToFoodLogs() {
  uni.switchTab({ url: '/pages/foodlog/foodlog' })
}

function goToAchievements() {
  // 后续实现成就页
  uni.showToast({ title: '成就勋章页开发中', icon: 'none' })
}

function goToHealthGoals() {
  // 已集成在个人中心，可跳转至健康目标详情页
  uni.showToast({ title: '健康目标页开发中', icon: 'none' })
}

onMounted(() => {
  loadProfile()
})

onShow(() => {
  loadProfile()
})
</script>

<template>
  <view class="mine-page">
    <!-- 用户信息卡片 -->
    <view class="user-card">
      <view class="avatar-wrap">
        <image
          v-if="profile?.avatar"
          class="avatar"
          :src="profile.avatar"
          mode="aspectFill"
        />
        <view v-else class="avatar-placeholder">
          <text class="avatar-emoji">🥗</text>
        </view>
      </view>
      <view class="user-info">
        <view class="nickname-row" @click="startEditNickname">
          <text class="nickname">{{ profile?.nickname || '轻食探索家' }}</text>
          <up-icon name="edit-pen" size="14" color="#999" />
        </view>
        <text class="user-id">ID: {{ userId }}</text>
      </view>
    </view>

    <!-- 编辑昵称弹窗 -->
    <view v-if="editingNickname" class="edit-mask" @click="editingNickname = false">
      <view class="edit-box" @click.stop>
        <text class="edit-title">修改昵称</text>
        <input
          v-model="nicknameInput"
          class="edit-input"
          placeholder="请输入昵称"
          maxlength="20"
        />
        <view class="edit-actions">
          <button class="edit-btn cancel" @click="editingNickname = false">取消</button>
          <button class="edit-btn confirm" @click="saveNickname">保存</button>
        </view>
      </view>
    </view>

    <!-- 编辑目标弹窗 -->
    <view v-if="editingGoal" class="edit-mask" @click="editingGoal = false">
      <view class="edit-box" @click.stop>
        <text class="edit-title">设置每日卡路里目标</text>
        <input
          v-model="goalInput"
          class="edit-input"
          type="number"
          placeholder="例如 1500"
        />
        <view class="edit-actions">
          <button class="edit-btn cancel" @click="editingGoal = false">取消</button>
          <button class="edit-btn confirm" @click="saveGoal">保存</button>
        </view>
      </view>
    </view>

    <!-- 数据统计 -->
    <view class="stats-card">
      <view class="stat-item" @click="goToFavorites">
        <text class="stat-num">{{ profile?.stats.favoriteCount || 0 }}</text>
        <text class="stat-label">我的收藏</text>
      </view>
      <view class="stat-item" @click="goToFoodLogs">
        <text class="stat-num">{{ profile?.stats.foodLogCount || 0 }}</text>
        <text class="stat-label">食记</text>
      </view>
      <view class="stat-item" @click="goToAchievements">
        <text class="stat-num">{{ profile?.stats.totalPoints || 0 }}</text>
        <text class="stat-label">绿叶积分</text>
      </view>
      <view class="stat-item" @click="goToAchievements">
        <text class="stat-num">{{ profile?.achievements.length || 0 }}</text>
        <text class="stat-label">成就勋章</text>
      </view>
    </view>

    <!-- 今日卡路里 -->
    <view class="calorie-card">
      <view class="calorie-header">
        <text class="calorie-title">今日摄入</text>
        <view class="calorie-goal" @click="startEditGoal">
          <text class="goal-text">目标 {{ profile?.dailyCalorieGoal || 1500 }} kcal</text>
          <up-icon name="edit-pen" size="12" color="#999" />
        </view>
      </view>
      <view class="progress-wrap">
        <view class="progress-bg">
          <view
            class="progress-fill"
            :style="{
              width: `${calorieProgress}%`,
              backgroundColor: calorieProgress > 100 ? '#f56c6c' : '#4CAF50',
            }"
          />
        </view>
        <view class="progress-info">
          <text class="current-calorie">{{ profile?.stats.todayCalories || 0 }} kcal</text>
          <text class="calorie-status">{{ calorieStatus }}</text>
        </view>
      </view>
    </view>

    <!-- 功能入口 -->
    <view class="menu-card">
      <view class="menu-item" @click="goToFavorites">
        <view class="menu-icon" style="background-color: #FFF3E0;">⭐</view>
        <view class="menu-content">
          <text class="menu-title">我的收藏</text>
          <text class="menu-desc">宝藏之家 / Pass / 想试试</text>
        </view>
        <up-icon name="arrow-right" size="14" color="#ccc" />
      </view>
      <view class="menu-item" @click="goToFoodLogs">
        <view class="menu-icon" style="background-color: #E3F2FD;">📝</view>
        <view class="menu-content">
          <text class="menu-title">我的食记</text>
          <text class="menu-desc">记录每一口健康</text>
        </view>
        <up-icon name="arrow-right" size="14" color="#ccc" />
      </view>
      <view class="menu-item" @click="goToAchievements">
        <view class="menu-icon" style="background-color: #F3E5F5;">🏅</view>
        <view class="menu-content">
          <text class="menu-title">成就勋章</text>
          <text class="menu-desc">解锁轻食探索里程碑</text>
        </view>
        <up-icon name="arrow-right" size="14" color="#ccc" />
      </view>
      <view class="menu-item" @click="goToHealthGoals">
        <view class="menu-icon" style="background-color: #E8F5E9;">🎯</view>
        <view class="menu-content">
          <text class="menu-title">健康目标</text>
          <text class="menu-desc">管理饮食偏好与卡路里</text>
        </view>
        <up-icon name="arrow-right" size="14" color="#ccc" />
      </view>
    </view>

    <!-- 最近成就 -->
    <view v-if="profile?.achievements.length" class="achievements-card">
      <view class="section-header">
        <text class="section-title">最近解锁</text>
      </view>
      <view class="achievement-list">
        <view
          v-for="item in profile.achievements.slice(0, 3)"
          :key="item.code"
          class="achievement-item"
        >
          <text class="achievement-icon">{{ item.icon || '🏅' }}</text>
          <view class="achievement-info">
            <text class="achievement-name">{{ item.name }}</text>
            <text class="achievement-desc">{{ item.description }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 底部提示 -->
    <view class="footer-tip">
      <text>探索健康轻食，从每一餐开始 🌿</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.mine-page {
  min-height: 100vh;
  background-color: #f5f5f5;
  padding-bottom: 40rpx;
}

.user-card {
  display: flex;
  align-items: center;
  padding: 48rpx 32rpx;
  background: linear-gradient(135deg, #e8f5e9 0%, #c8e6c9 100%);
}

.avatar-wrap {
  margin-right: 28rpx;
}

.avatar {
  width: 120rpx;
  height: 120rpx;
  border-radius: 60rpx;
  border: 4rpx solid #ffffff;
}

.avatar-placeholder {
  width: 120rpx;
  height: 120rpx;
  border-radius: 60rpx;
  background-color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 4rpx solid #ffffff;
}

.avatar-emoji {
  font-size: 60rpx;
}

.user-info {
  flex: 1;
  min-width: 0;
}

.nickname-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.nickname {
  font-size: 36rpx;
  font-weight: 600;
  color: #2e7d32;
}

.user-id {
  display: block;
  margin-top: 12rpx;
  font-size: 22rpx;
  color: #689f38;
  word-break: break-all;
}

.edit-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.edit-box {
  width: 560rpx;
  background-color: #ffffff;
  border-radius: 20rpx;
  padding: 40rpx;
}

.edit-title {
  display: block;
  font-size: 32rpx;
  font-weight: 600;
  color: #333;
  margin-bottom: 24rpx;
  text-align: center;
}

.edit-input {
  width: 100%;
  height: 80rpx;
  background-color: #f5f5f5;
  border-radius: 12rpx;
  padding: 0 24rpx;
  font-size: 28rpx;
  box-sizing: border-box;
}

.edit-actions {
  display: flex;
  gap: 24rpx;
  margin-top: 32rpx;
}

.edit-btn {
  flex: 1;
  height: 76rpx;
  line-height: 76rpx;
  font-size: 28rpx;
  border-radius: 12rpx;
  border: none;
}

.edit-btn.cancel {
  background-color: #f5f5f5;
  color: #666;
}

.edit-btn.confirm {
  background-color: #4caf50;
  color: #ffffff;
}

.stats-card {
  display: flex;
  margin: 24rpx;
  padding: 32rpx 0;
  background-color: #ffffff;
  border-radius: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.stat-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-right: 1rpx solid #f0f0f0;
}

.stat-item:last-child {
  border-right: none;
}

.stat-num {
  font-size: 40rpx;
  font-weight: 700;
  color: #333;
}

.stat-label {
  margin-top: 8rpx;
  font-size: 24rpx;
  color: #999;
}

.calorie-card {
  margin: 0 24rpx 24rpx;
  padding: 32rpx;
  background-color: #ffffff;
  border-radius: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.calorie-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24rpx;
}

.calorie-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
}

.calorie-goal {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.goal-text {
  font-size: 24rpx;
  color: #999;
}

.progress-bg {
  height: 20rpx;
  background-color: #e8f5e9;
  border-radius: 10rpx;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 10rpx;
  transition: width 0.3s ease;
}

.progress-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16rpx;
}

.current-calorie {
  font-size: 28rpx;
  font-weight: 600;
  color: #4caf50;
}

.calorie-status {
  font-size: 24rpx;
  color: #999;
}

.menu-card {
  margin: 0 24rpx 24rpx;
  background-color: #ffffff;
  border-radius: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
  overflow: hidden;
}

.menu-item {
  display: flex;
  align-items: center;
  padding: 28rpx 32rpx;
  border-bottom: 1rpx solid #f5f5f5;
}

.menu-item:last-child {
  border-bottom: none;
}

.menu-icon {
  width: 72rpx;
  height: 72rpx;
  border-radius: 36rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36rpx;
  margin-right: 24rpx;
}

.menu-content {
  flex: 1;
  min-width: 0;
}

.menu-title {
  display: block;
  font-size: 30rpx;
  color: #333;
}

.menu-desc {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  color: #999;
}

.achievements-card {
  margin: 0 24rpx 24rpx;
  padding: 32rpx;
  background-color: #ffffff;
  border-radius: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.section-header {
  margin-bottom: 24rpx;
}

.section-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
}

.achievement-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.achievement-item {
  display: flex;
  align-items: center;
}

.achievement-icon {
  width: 64rpx;
  height: 64rpx;
  border-radius: 32rpx;
  background-color: #fff8e1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32rpx;
  margin-right: 20rpx;
}

.achievement-info {
  flex: 1;
  min-width: 0;
}

.achievement-name {
  display: block;
  font-size: 28rpx;
  color: #333;
}

.achievement-desc {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: #999;
}

.footer-tip {
  text-align: center;
  padding: 24rpx;
}

.footer-tip text {
  font-size: 24rpx;
  color: #bbb;
}
</style>
