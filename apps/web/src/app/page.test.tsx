import { render, screen } from '@testing-library/react'
import HomePage from './page'

describe('HomePage', () => {
  it('renders the dashboard title', () => {
    render(<HomePage />)
    expect(screen.getByText('CXR')).toBeInTheDocument()
    expect(screen.getByText('Verify')).toBeInTheDocument()
  })

  it('renders the three metric cards', () => {
    render(<HomePage />)
    expect(screen.getByText('Studies received')).toBeInTheDocument()
    expect(screen.getByText('Reports generated')).toBeInTheDocument()
    expect(screen.getByText('Pending reviews')).toBeInTheDocument()
  })

  it('shows development environment badge', () => {
    render(<HomePage />)
    expect(screen.getByText('Development environment')).toBeInTheDocument()
  })
})