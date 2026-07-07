<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'

const title = ref('我的')

onShow(() => {
  console.log('Mine page showed')
})
</script>

<template>
  <view class="container">
    <up-text :text="title" size="20" bold align="center" />
    <view class="tip">
      <up-text text="个人中心" type="info" size="14" align="center" />
    </view>
  </view>
</template>

<style lang="scss" scoped>
.container {
  padding: 40rpx;
}
.tip {
  margin-top: 40rpx;
}
</style>
