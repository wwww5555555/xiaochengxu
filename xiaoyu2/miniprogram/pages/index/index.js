// pages/index/index.js
const app = getApp();
Page({
  data: { currentTab: 1, posts: [], dailyQuote: "真正的发现之旅不在于寻找新的景观，而在于拥有新的眼光。" },
  onShow() { this.fetchPosts(); },
  switchTab(e) { this.setData({ currentTab: e.currentTarget.dataset.tab }); this.fetchPosts(); },
  
  fetchPosts() {
    wx.request({
      url: `${app.globalData.baseURL}/posts?type=${this.data.currentTab}`,
      success: (res) => { this.setData({ posts: res.data.data }); }
    });
  },

  // 点赞功能
  likePost(e) {
    if (!app.globalData.userInfo.is_verified) return wx.navigateTo({ url: '/pages/auth/auth' });
    const postId = e.currentTarget.dataset.id;
    wx.request({
      url: `${app.globalData.baseURL}/like`,
      method: 'POST',
      data: { openid: app.globalData.openid, post_id: postId },
      success: (res) => {
        wx.showToast({ title: res.data.msg, icon: 'none' });
        if(res.data.success) this.fetchPosts(); // 刷新点赞数
      }
    });
  }
});