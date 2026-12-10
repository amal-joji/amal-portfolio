'use client';

import React from 'react';
import { ThemeProvider } from '../context/ThemeContext';
import { ResumeProvider } from '../context/ResumeContext';

export default function Providers({ children }) {
  return (
    <ThemeProvider>
      <ResumeProvider>{children}</ResumeProvider>
    </ThemeProvider>
  );
}
