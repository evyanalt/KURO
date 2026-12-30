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
