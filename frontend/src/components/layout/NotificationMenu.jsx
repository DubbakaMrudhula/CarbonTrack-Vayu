import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { BellIcon, CheckCircleIcon } from '../common/VayuIcons';
import notificationService from '../../api/notificationService';

export default function NotificationMenu({ className = '' }) {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const menuRef = useRef(null);
  const isOpenRef = useRef(false);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  const fetchUnreadCount = async () => {
    try {
      const data = await notificationService.getUnreadCount();
      setUnreadCount(typeof data === 'number' ? data : (data?.unreadCount || 0));
    } catch {
      // Ignore background poll errors
    }
  };

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const data = await notificationService.getNotifications();
      const items = Array.isArray(data)
        ? data
        : (Array.isArray(data?.content) ? data.content : []);
      setNotifications(items);
    } catch {
      // Ignore background errors
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 30000);
    let delayedTimer = null;

    const handleActivityLogged = () => {
      fetchUnreadCount();
      if (isOpenRef.current) {
        fetchNotifications();
      }
      if (delayedTimer) clearTimeout(delayedTimer);
      delayedTimer = setTimeout(() => {
        fetchUnreadCount();
        if (isOpenRef.current) {
          fetchNotifications();
        }
      }, 300);
    };

    window.addEventListener('vayu:activity-logged', handleActivityLogged);
    return () => {
      clearInterval(interval);
      if (delayedTimer) clearTimeout(delayedTimer);
      window.removeEventListener('vayu:activity-logged', handleActivityLogged);
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchNotifications();
      fetchUnreadCount();
    }
  }, [isOpen]);

  // Click outside and Escape handler
  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleToggle = () => {
    setIsOpen(!isOpen);
  };

  const handleMarkAsRead = async (id, isRead) => {
    if (isRead) return;
    try {
      await notificationService.markAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true, readAt: new Date().toISOString() } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignore
    }
  };

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return;
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, read: true, readAt: new Date().toISOString() }))
      );
      setUnreadCount(0);
    } catch {
      // Ignore
    }
  };

  const formatTimestamp = (isoString) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className={`notification-menu-wrapper ${className}`} ref={menuRef}>
      <button
        type="button"
        className="notification-trigger-btn"
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={isOpen}
        onClick={handleToggle}
      >
        <BellIcon size={18} />
        {unreadCount > 0 && (
          <span className="notification-badge-count" aria-hidden="true">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="notification-dropdown-panel" role="region" aria-label="Notifications panel">
          <div className="notification-panel-header">
            <h3 className="notification-panel-title">Notifications</h3>
            {unreadCount > 0 && (
              <button
                type="button"
                className="notification-mark-all-btn"
                onClick={handleMarkAllAsRead}
              >
                Mark all as read
              </button>
            )}
          </div>

          <div className="notification-panel-body">
            {loading ? (
              <div className="notification-empty">Loading notifications...</div>
            ) : notifications.length === 0 ? (
              <div className="notification-empty">No notifications yet.</div>
            ) : (
              <ul className="notification-list">
                {notifications.map((item) => {
                  const isRead = Boolean(item.read || item.readAt);
                  return (
                    <li
                      key={item.id}
                      className={`notification-item ${isRead ? 'read' : 'unread'}`}
                      onClick={() => handleMarkAsRead(item.id, isRead)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          handleMarkAsRead(item.id, isRead);
                        }
                      }}
                    >
                      <div className="notification-item-content">
                        <div className="notification-item-top">
                          <span className="notification-item-title">{item.title}</span>
                          <span className="notification-item-time">
                            {formatTimestamp(item.createdAt)}
                          </span>
                        </div>
                        <p className="notification-item-message">{item.body || item.message}</p>
                        {item.type === 'BADGE_EARNED' && (
                          <div style={{ marginTop: '6px' }}>
                            <Link
                              to="/trophies"
                              onClick={() => {
                                handleMarkAsRead(item.id, isRead);
                                setIsOpen(false);
                              }}
                              style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-accent)' }}
                            >
                              Open Trophy Room
                            </Link>
                          </div>
                        )}
                      </div>
                      {!isRead && <span className="notification-unread-dot" title="Unread" />}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

