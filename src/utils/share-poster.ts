import QRCode from 'qrcode';
import type { IDailyShare } from '@/api/types';

/**
 * 分享海报生成（仅 H5）：离屏 canvas 绘制「封面 + 文案 + 二维码」
 * 封面为后端完整 URL，跨域未开 CORS 时降级为渐变占位，不影响海报导出
 */

const W = 750;
const H = 1200;
/** 卡片区域 */
const CARD_X = 40;
const CARD_Y = 40;
const CARD_W = 670;
const CARD_H = 1100;
/** 封面高度 */
const COVER_H = 600;

/** 加载图片（crossOrigin 允许 canvas 导出；失败返回 null 由调用方降级） */
const loadImage = (url?: string): Promise<HTMLImageElement | null> =>
    new Promise(resolve => {
        if (!url) return resolve(null);
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
    });

/** 圆角矩形路径 */
const roundRect = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
};

/** 按宽度换行，超出 maxLines 截断加省略号 */
const wrapText = (
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
    maxLines: number
): string[] => {
    const lines: string[] = [];
    let line = '';
    for (const ch of text) {
        if (ctx.measureText(line + ch).width > maxWidth) {
            lines.push(line);
            line = ch;
            if (lines.length === maxLines) {
                lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…';
                return lines;
            }
        } else {
            line += ch;
        }
    }
    if (line) lines.push(line);
    return lines.slice(0, maxLines);
};

/** cover 模式绘制图片到目标区域（居中裁剪） */
const drawImageCover = (
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement | null,
    x: number,
    y: number,
    w: number,
    h: number
) => {
    ctx.save();
    roundRect(ctx, x, y, w, h, 0);
    ctx.clip();
    if (img) {
        const scale = Math.max(w / img.width, h / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    } else {
        // 跨域失败降级：天蓝渐变占位
        const grad = ctx.createLinearGradient(x, y, x + w, y + h);
        grad.addColorStop(0, '#7DD3FC');
        grad.addColorStop(1, '#0EA5E9');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
};

/** 分享页链接（H5 hash 路由指向详情页） */
export const buildShareLink = (share: IDailyShare): string => {
    const { origin, pathname } = window.location;
    return `${origin}${pathname}#/pages/detail/Index?id=${share.id}`;
};

/** 生成分享海报 dataURL */
export async function generateSharePoster(
    share: IDailyShare
): Promise<string> {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas unavailable');

    /* 背景：浅蓝渐变 */
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#F0F9FF');
    bg.addColorStop(1, '#E0F2FE');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    /* 白色卡片 */
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, CARD_X, CARD_Y, CARD_W, CARD_H, 32);
    ctx.fill();
    ctx.restore();

    /* 封面：视频为 FFmpeg 截图（shareUrl），否则取第一个图片文件 */
    const coverUrl =
        share.shareUrl || share.files?.find(f => f.fileType === 'image')?.url;
    const cover = await loadImage(coverUrl || undefined);
    drawImageCover(ctx, cover, CARD_X, CARD_Y, CARD_W, COVER_H);

    /* 标题（最多两行） */
    const title = share.title || share.content || '旅行日常';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 36px sans-serif';
    wrapText(ctx, title, CARD_W - 80, 2).forEach((line, i) => {
        ctx.fillText(line, CARD_X + 40, CARD_Y + COVER_H + 44 + i * 52);
    });

    /* 正文（一行） */
    if (share.content) {
        ctx.fillStyle = '#64748B';
        ctx.font = '28px sans-serif';
        const [contentLine] = wrapText(
            ctx,
            share.content,
            CARD_W - 80,
            1
        );
        ctx.fillText(contentLine, CARD_X + 40, CARD_Y + COVER_H + 160);
    }

    /* 分割线 */
    ctx.strokeStyle = '#F1F5F9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(CARD_X + 40, CARD_Y + COVER_H + 220);
    ctx.lineTo(CARD_X + CARD_W - 40, CARD_Y + COVER_H + 220);
    ctx.stroke();

    /* 左下：用户名 + 时间 */
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 30px sans-serif';
    ctx.fillText(
        `@${share.userName || '旅行者'}`,
        CARD_X + 40,
        CARD_Y + COVER_H + 256
    );
    ctx.fillStyle = '#94A3B8';
    ctx.font = '24px sans-serif';
    ctx.fillText(
        share.createTime || '',
        CARD_X + 40,
        CARD_Y + COVER_H + 300
    );

    /* 右下：二维码（扫码进入详情页） */
    const link = buildShareLink(share);
    const qrDataUrl = await QRCode.toDataURL(link, {
        width: 300,
        margin: 1,
        color: { dark: '#0F172A', light: '#FFFFFF' },
    });
    const qr = await loadImage(qrDataUrl);
    const qrSize = 140;
    const qrX = CARD_X + CARD_W - qrSize - 40;
    const qrY = CARD_Y + CARD_H - qrSize - 44;
    if (qr) ctx.drawImage(qr, qrX, qrY, qrSize, qrSize);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('扫码查看', qrX + qrSize / 2, qrY + qrSize + 12);
    ctx.textAlign = 'left';

    /* 卡片外底部 slogan */
    ctx.fillStyle = '#94A3B8';
    ctx.font = '26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('— 旅行日常 · 记录你的旅途时光 —', W / 2, H - 42);
    ctx.textAlign = 'left';

    return canvas.toDataURL('image/png');
}
