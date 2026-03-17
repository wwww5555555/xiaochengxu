// pages/auth/auth.js
const app = getApp();
Page({
  data: { student_id: '', class_name: '' },
  inputStudentId(e) { this.setData({ student_id: e.detail.value }) },
  inputClass(e) { this.setData({ class_name: e.detail.value }) },
  submitAuth() {
    if(!this.data.student_id || !this.data.class_name) return wx.showToast({ title: '请填写完整', icon: 'none' });
    wx.request({
      url: `${app.globalData.baseURL}/verify`,
      method: 'POST',
      data: { openid: app.globalData.openid, student_id: this.data.student_id, class_name: this.data.class_name },
      success: (res) => {
        if(res.data.success) {
          wx.showToast({ title: '认证成功' });
          app.fetchUserInfo(); // 刷新全局状态
          setTimeout(() => wx.navigateBack(), 1500);
        }
      }
    });
  }
});