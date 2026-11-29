# OSS 导出替换表（sed -E；只动完整域名/URL/路径/包名，裸词 codeboss 绝不替换）
s/dl\.xygulu\.top/download.example.com/g
s/codeboss\.xygulu\.top/relay.example.com/g
s/top\.xygulu\./com.example./g
s/testflight\.apple\.com\/join\/[A-Za-z0-9]+/testflight.apple.com\/join\/XXXXXXXX/g
s/浙ICP备[0-9]+号//g
s/\/Users\/xuxingyu/\/home\/dev/g
s|~/.codeboss|~/.codeboss|g
