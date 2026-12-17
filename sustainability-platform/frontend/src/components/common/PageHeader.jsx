import React from 'react';

/**
 * Standard page header with title, descriptive subtitle, and optional controls.
 */
export default function PageHeader({ title, description, children, className = '' }) {
  return (
    <div className={`page-header ${className}`}>
      <div className="page-header-content">
        <h1 className="page-header-title">{title}</h1>
        {description && <p className="page-header-description">{description}</p>}
      </div>
      {children && <div className="page-header-actions">{children}</div>}
    </div>
  );
}

