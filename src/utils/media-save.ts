/**
 * 保存媒体到系统相册（跨端统一入口）
 * - H5：图片走浏览器下载（saveImageToPhotosAlbum）；视频接口不支持，由调用方隐藏入口
 * - 小程序/APP：网络地址需先 downloadFile 落地本地再写入相册
 * - 授权被拒时弹出系统设置引导（scope.writePhotosAlbum）
 */
const AUTH_DENY_RE = /auth\s?deny|authorize|permission/i;

/** 打开设置页引导用户开启相册权限 */
const guideToSetting = () => {
    uni.showModal({
        title: '需要相册权限',
        content: '请在设置中开启「保存到相册」权限后重试',
        confirmText: '去设置',
        success: res => {
            if (res.confirm) uni.openSetting();
        },
    });
};

/** 写入相册失败统一处理：权限拒绝引导设置，其余提示失败 */
const handleSaveFail = (errMsg?: string) => {
    if (errMsg && AUTH_DENY_RE.test(errMsg)) {
        guideToSetting();
        return;
    }
    uni.showToast({ title: '保存失败，请稍后重试', icon: 'none' });
};

/** 保存图片到相册 */
export function saveImageToAlbum(url: string): Promise<void> {
    return new Promise(resolve => {
        const doSave = (filePath: string) => {
            uni.saveImageToPhotosAlbum({
                filePath,
                success: () => {
                    uni.showToast({ title: '已保存到相册', icon: 'success' });
                    resolve();
                },
                fail: err => {
                    handleSaveFail(err.errMsg);
                    resolve();
                },
            });
        };
        // #ifdef H5
        doSave(url);
        // #endif
        // #ifndef H5
        uni.downloadFile({
            url,
            success: res =>
                res.statusCode === 200
                    ? doSave(res.tempFilePath)
                    : handleSaveFail(),
            fail: () => handleSaveFail(),
        });
        // #endif
    });
}

/** 保存视频到相册（H5 不支持，调用方需用 hasVideoSaveAbility 控制入口显隐） */
export function saveVideoToAlbum(url: string): Promise<void> {
    return new Promise(resolve => {
        const doSave = (filePath: string) => {
            uni.saveVideoToPhotosAlbum({
                filePath,
                success: () => {
                    uni.showToast({ title: '已保存到相册', icon: 'success' });
                    resolve();
                },
                fail: err => {
                    handleSaveFail(err.errMsg);
                    resolve();
                },
            });
        };
        // #ifndef H5
        uni.downloadFile({
            url,
            success: res =>
                res.statusCode === 200
                    ? doSave(res.tempFilePath)
                    : handleSaveFail(),
            fail: () => handleSaveFail(),
        });
        // #endif
    });
}

/** 当前平台是否支持保存视频到相册（saveVideoToPhotosAlbum 仅 App/小程序支持） */
export function hasVideoSaveAbility(): boolean {
    let supported = true;
    // #ifdef H5
    supported = false;
    // #endif
    return supported;
}
