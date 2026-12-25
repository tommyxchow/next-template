import { render, screen } from '@testing-library/react'
import HomePage from './page'

// Usage: bun run test:integration

test('renders the page heading and description', () => {
  render(<HomePage />)

  expect(
    screen.getByRole('heading', { level: 1, name: /next-template/i }),
  ).toBeInTheDocument()

  expect(
    screen.getByText(/a minimal next\.js starter template/i),
  ).toBeInTheDocument()
})
