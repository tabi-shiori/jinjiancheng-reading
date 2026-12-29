# 金渐成公开阅读站

用户于 2026-11-06 授权：以后新文章导入完成后，直接同步更新本公开阅读站，不再单独确认。旧交接文件中逐次请求公开站发布批准的要求已被该授权取代。

站点：https://tabi-shiori.github.io/jinjiancheng-reading/

沿用现有文章归档、页面净化与来源标注流程，维持 noindex、robots Disallow、请勿转载提示和历史私人内容屏蔽。只发布阅读层需要的文件，不发布私库备份包或原始 PDF。完成必要的增量核对后发布并记录实际提交及上线结果；不过度测试。

此约定不改变仓库权限、分享范围、域名或 ChatGPT Sites。

## v3 构建与搜索索引（2026-12-29）

本仓库静态页面、轻量目录 `catalog-index.js`、`archive.js` 与年份全文分片 `search-shards/fulltext-YYYY.js` 均由私库 `tools/build_reading_site.py --target public` 确定性生成；旧版 `search-index.js` 与 `search-index-811.js`..`845.js` 已移除。请勿手工编辑压缩 HTML，统一在私库更新真源数据后重跑构建与 `tools/validate_site.py`。
