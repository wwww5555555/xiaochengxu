// pages/publish/publish.js
const app = getApp();
Page({
  data: { type: 1, content: '', subject: '', images: [] },
  switchType(e) { this.setData({ type: e.currentTarget.dataset.type }) },
  inputContent(e) { this.setData({ content: e.detail.value }) },
  inputSubject(e) { this.setData({ subject: e.detail.value }) },
  
  // 选择并上传图片到 Node.js 服务器
  chooseImage() {
    wx.chooseMedia({
      count: 1, mediaType: ['image'],
      success: (res) => {
        const tempFilePath = res.tempFiles[0].tempFilePath;
        wx.uploadFile({
          url: `${app.globalData.baseURL}/upload`,
          filePath: tempFilePath,
          name: 'file',
          success: (uploadRes) => {
            const data = JSON.parse(uploadRes.data);
            if(data.success) {
              this.setData({ images: [...this.data.images, data.url] });
            }
          }
        });
      }
    });
  },

  submitPost() {
    if (!app.globalData.userInfo.is_verified) {
      return wx.showModal({ title: '提示', content: '请先完成班级认证', success: (res) => { if(res.confirm) wx.navigateTo({ url: '/pages/auth/auth' }) }});
    }
    if (!this.data.content) return wx.showToast({ title: '内容不能为空', icon: 'none' });

    wx.request({
      url: `${app.globalData.baseURL}/posts`,
      method: 'POST',
      data: {
        openid: app.globalData.openid, type: this.data.type,
        content: this.data.content, subject: this.data.subject,
        media_urls: this.data.images
      },
      success: (res) => {
        if(res.data.success) {
          wx.showToast({ title: '发布成功，获得积分!' });
          setTimeout(() => wx.switchTab({ url: '/pages/index/index' }), 1500);
        }
      }
    });
  }
});