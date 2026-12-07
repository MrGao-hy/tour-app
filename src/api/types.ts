/** 角色 */
export interface IRole {
    id: number | string;
    value: string;
    label: string;
    description?: string;
    sortOrder?: number;
}

/** 头像（非表字段，由 avatarFileId 装配） */
export interface IAvatar {
    id: string;
    url: string;
}

/** 用户（password 接口会返回但禁止展示） */
export interface IUser {
    id: string;
    userName: string;
    name?: string;
    phone?: string;
    email?: string;
    avatarFileId?: string;
    avatar?: IAvatar | null;
    roles?: IRole[];
    douyinId?: string;
    /** QQ号 */
    qq?: string;
    /** 身份证号 */
    idCard?: string;
    loginEnabled?: boolean;
    signature?: string;
    birthDate?: string;
    sex?: string;
    school?: string;
    education?: string;
    major?: string;
    constellation?: string;
    province?: string;
    city?: string;
    counties?: string;
    address?: string;
    createTime?: string;
}

/** 图形验证码 */
export interface IVerifyCode {
    /** 验证码标识，登录时作为 uuid 传回 */
    id: string;
    /** 完整 data URL，可直接作为 img src */
    image: string;
}

/** 登录结果 */
export interface ILoginResult {
    token: string;
}

/** 分享下的文件明细 */
export interface IShareFile {
    id: string;
    fileType: 'image' | 'video' | string;
    sizeBytes?: number;
    sizeText?: string;
    url: string;
    success?: boolean;
    message?: string;
}

/** 日常分享动态 */
export interface IDailyShare {
    id: string;
    userId: string;
    title?: string;
    content?: string;
    /** 封面文件ID */
    fileId?: string;
    /** 封面地址 */
    shareUrl?: string;
    createTime?: string;
    /** 文件列表 */
    files?: IShareFile[];
    userName?: string;
    avatar?: IAvatar | null;
    /** 兼容别名，值同 id */
    groupId?: string;
    /** 兼容别名，值同 title */
    groupName?: string;
    fileCount?: number;
}

/** 分享封面列表项（轻量接口）：封面为图片缩略图 / 视频截图，详情页再拉全量文件 */
export interface IShareCover {
    /** 分享 ID（详情 / 删除等接口使用） */
    shareId: string;
    title?: string;
    /** 封面地址（完整 URL）；视频截图生成失败时为 null */
    coverUrl: string | null;
    /** 封面类型：image / video */
    coverType: IShareFile['fileType'];
    /** 分享下的文件总数 */
    fileCount?: number;
    createTime?: string;
    userId?: string;
    userName?: string;
    avatar?: IAvatar | null;
}

/** 分页结果 */
export interface IPage<T> {
    records: T[];
    total: number;
    size: number;
    current: number;
    pages: number;
}

/** 分片上传初始化结果 */
export interface IChunkInitResult {
    /** 本次上传会话 ID，后续分片与合并请求原样携带；断点续传时沿用旧值 */
    uploadId: string;
    /** 服务端已存在的分片序号（升序），前端跳过这些分片只传缺失部分 */
    uploadedChunks: number[];
}

/** 上传文件记录（分片合并完成 / 分享文件明细共用） */
export interface IUploadFileRecord {
    id: string;
    userId?: string;
    primaryName?: string;
    extension?: string;
    fileType?: IShareFile['fileType'];
    sizeBytes?: number;
    sizeText?: string;
    path?: string;
    fileName?: string;
    /** 完整访问地址 */
    url: string;
    success?: boolean;
    message?: string;
}
