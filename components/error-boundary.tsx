"use client";

import { Component, type ReactNode } from "react";
import { Card, Text, Button } from "frosted-ui";
import { createErrorHandler } from "@/lib/error-handler";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: { componentStack: string }) {
    const errorHandler = createErrorHandler({
      component: 'ErrorBoundary',
      metadata: {
        componentStack: errorInfo.componentStack,
      },
    });
    errorHandler.handle(error);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex items-center justify-center min-h-screen p-8">
          <Card className="p-8 max-w-md w-full">
            <div className="flex flex-col gap-4">
              <Text size="4" weight="bold" className="text-gray-12">
                Something went wrong
              </Text>
              <Text size="2" className="text-gray-11">
                {this.state.error?.message || 'An unexpected error occurred'}
              </Text>
              <Button
                onClick={this.handleReset}
                variant="surface"
                size="2"
              >
                Try again
              </Button>
            </div>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

