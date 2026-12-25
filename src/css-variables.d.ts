import 'react'

declare module 'react' {
  // Lets `style={{ '--width': '4rem' }}` type check without a cast
  interface CSSProperties {
    [variable: `--${string}`]: string | number | undefined
  }
}
