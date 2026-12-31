declare module '*.css?raw' {
  const contents: string
  export default contents
}

declare module '*.json?url' {
  const url: string
  export default url
}

declare module '*.svg?url' {
  const url: string
  export default url
}

declare const __KURO_BUILD_INFO__: {
  versionName: string
  versionCode: string
  commit: string
  buildDate: string
}
