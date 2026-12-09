import React, { Component } from 'react';

import { AlertTriangle, RefreshCw, Home } from 'lucide-react';











export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  handleGoHome = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (/*#__PURE__*/
        React.createElement("div", { className: "min-h-screen flex items-center justify-center bg-gray-50 p-4" }, /*#__PURE__*/
        React.createElement("div", { className: "max-w-md w-full bg-white rounded-lg shadow-lg p-8 text-center" }, /*#__PURE__*/
        React.createElement("div", { className: "flex justify-center mb-4" }, /*#__PURE__*/
        React.createElement("div", { className: "p-3 bg-red-100 rounded-full" }, /*#__PURE__*/
        React.createElement(AlertTriangle, { className: "h-8 w-8 text-red-600" })
        )
        ), /*#__PURE__*/
        React.createElement("h2", { className: "text-xl font-semibold text-gray-900 mb-2" }, "Something went wrong"

        ), /*#__PURE__*/
        React.createElement("p", { className: "text-gray-600 mb-6" }, "An unexpected error occurred. Please try again or return to the dashboard."

        ),
        this.state.error && /*#__PURE__*/
        React.createElement("details", { className: "mb-6 text-left" }, /*#__PURE__*/
        React.createElement("summary", { className: "text-sm text-gray-500 cursor-pointer hover:text-gray-700" }, "Error details"

        ), /*#__PURE__*/
        React.createElement("pre", { className: "mt-2 text-xs text-red-600 bg-red-50 p-3 rounded overflow-auto" },
        this.state.error.message, "\n\n", this.state.error.stack
        )
        ), /*#__PURE__*/

        React.createElement("div", { className: "flex gap-3 justify-center" }, /*#__PURE__*/
        React.createElement("button", {
          onClick: this.handleReset,
          className: "flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors" }, /*#__PURE__*/

        React.createElement(RefreshCw, { className: "h-4 w-4" }), "Try Again"

        ), /*#__PURE__*/
        React.createElement("button", {
          onClick: this.handleGoHome,
          className: "flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors" }, /*#__PURE__*/

        React.createElement(Home, { className: "h-4 w-4" }), "Go to Dashboard"

        )
        )
        )
        ));

    }

    return this.props.children;
  }
}