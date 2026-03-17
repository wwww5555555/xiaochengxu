// app.js
App({
  globalData: {
    baseURL: 'http://127.0.0.1:3000/api',
    // 本地测试专用 openid
    openid: 'test_student_001', 
    userInfo: null
  },
  onLaunch() {
    // 模拟登录并获取/注册用户信息
    wx.request({
      url: `${this.globalData.baseURL}/login`,
      method: 'POST',
      data: { openid: this.globalData.openid, nickname: '知笺新同学', avatar_url: '' },
      success: () => this.fetchUserInfo()
    });
  },
  fetchUserInfo() {
    wx.request({
      url: `${this.globalData.baseURL}/user?openid=${this.globalData.openid}`,
      success: (res) => { this.globalData.userInfo = res.data.data; }
    });
  }
})