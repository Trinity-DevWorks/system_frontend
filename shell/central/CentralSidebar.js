"use client";

import WorkspaceBrandMark from "@/features/settings/components/WorkspaceBrandMark";
import { Link } from "@/i18n/navigation";
import { SHELL_CHROME_HEIGHT_PX } from "@/shell/shell-metrics";
import { useSidebarCollapse } from "@/shell/SidebarCollapseContext";
import {
  filterMenuItemsByQuery,
  pickSearchEnterTarget,
} from "@/shell/sidebar/filter-nav-items";
import { findNavIconForPath } from "@/shell/sidebar/main-nav";
import { SearchOutlined, StarFilled, StarOutlined } from "@ant-design/icons";
import { Input, Tooltip } from "antd";
import { useEffect, useMemo, useRef, useState } from "react";

/**
 * Plain left-clicks stay in this tab. Modified clicks and the browser's own
 * context menu ("Open in new tab") follow the real href.
 *
 * @param {import("react").MouseEvent<HTMLAnchorElement>} event
 */
function isNewTabClick(event) {
  return (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  );
}

/**
 * One page row: a real link (so "Open in new tab" works) plus a pin star.
 * Icon only, with a tooltip and no star, when the sidebar is collapsed.
 */
function NavRow({
  path,
  icon,
  label,
  active,
  bookmarked,
  collapsed,
  tooltipPlacement,
  onNavigate,
  onToggleBookmark,
  labels,
}) {
  const className = [
    "central-nav-row",
    active ? "is-active" : "",
    bookmarked ? "is-bookmarked" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const link = (
    <Link
      href={path}
      className="central-nav-row-main"
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? label : undefined}
      onClick={(event) => {
        if (isNewTabClick(event)) return;
        event.preventDefault();
        onNavigate(path);
      }}
    >
      <span className="central-nav-row-icon" aria-hidden>
        {icon}
      </span>
      <span className="central-nav-row-label">{label}</span>
    </Link>
  );

  return (
    <div className={className}>
      {collapsed ? (
        <Tooltip title={label} placement={tooltipPlacement}>
          {link}
        </Tooltip>
      ) : (
        link
      )}
      {!collapsed ? (
        <button
          type="button"
          className="central-nav-row-star"
          aria-label={bookmarked ? labels.removeBookmark : labels.addBookmark}
          aria-pressed={bookmarked}
          onClick={() => onToggleBookmark(path)}
        >
          {bookmarked ? <StarFilled /> : <StarOutlined />}
        </button>
      ) : null}
    </div>
  );
}

/**
 * A titled group of rows. `items` are `{ path, label, icon }`.
 */
function NavGroup({ title, action, items, rowProps }) {
  return (
    <div className="central-nav-section" role="group" aria-label={title}>
      {title ? (
        <div className="central-nav-section-head">
          <div className="central-nav-section-title">{title}</div>
          {action && !rowProps.collapsed ? (
            <button
              type="button"
              className="central-nav-section-action"
              onClick={action.onClick}
            >
              {action.label}
            </button>
          ) : null}
        </div>
      ) : null}
      {items.map((item) => (
        <NavRow
          key={item.path}
          {...rowProps}
          path={item.path}
          icon={item.icon}
          label={item.label}
          active={rowProps.selectedPath === item.path}
          bookmarked={rowProps.bookmarkedPaths.has(item.path)}
        />
      ))}
    </div>
  );
}

/** Nav entry → `{ title, items }`; a leaf section becomes an untitled group of one. */
function toGroup(item) {
  if (item.children?.length) {
    return {
      id: item.key,
      title: item.label,
      items: item.children.map((child) => ({
        path: child.key,
        label: child.label,
        icon: child.icon,
      })),
    };
  }
  return {
    id: item.key,
    title: null,
    items: [{ path: item.key, label: item.label, icon: item.icon }],
  };
}

/**
 * Platform console sidebar: one full-height plum column listing every central
 * section and page, with a search box and pinned pages on top. Shares collapse
 * state with the header toggle through `SidebarCollapseContext`; on phones it
 * opens over the page.
 *
 * @param {{
 *   navItems: Array<{ key: string, label: string, icon?: import("react").ReactNode, placement?: string, children?: Array<{ key: string, label: string, icon?: import("react").ReactNode }> }>,
 *   selectedPath: string | null,
 *   onNavigate: (path: string) => void,
 *   brand: string,
 *   consoleLabel: string,
 *   onBrandClick: () => void,
 *   isRtl: boolean,
 *   searchQuery: string,
 *   onSearchChange: (value: string) => void,
 *   bookmarks: Array<{ path: string, label: string }>,
 *   bookmarkedPaths: Set<string>,
 *   onToggleBookmark: (path: string) => void,
 *   onClearBookmarks: () => void,
 *   labels: {
 *     nav: string, pinned: string, clearAll: string, searchResults: string,
 *     searchPlaceholder: string, searchAria: string, noResults: string,
 *     addBookmark: string, removeBookmark: string,
 *   },
 * }} props
 */
export default function CentralSidebar({
  navItems,
  selectedPath,
  onNavigate,
  brand,
  consoleLabel,
  onBrandClick,
  isRtl,
  searchQuery,
  onSearchChange,
  bookmarks,
  bookmarkedPaths,
  onToggleBookmark,
  onClearBookmarks,
  labels,
}) {
  const { collapsed, setCollapsed, mobileOpen, setMobileOpen } = useSidebarCollapse();
  /** Width animates only after mount, so the saved state never animates in on load. */
  const [motionReady, setMotionReady] = useState(false);
  const searchInputRef = useRef(null);
  /** Set when the collapsed search icon expands the sidebar; focus follows once the input shows. */
  const focusSearchRef = useRef(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setMotionReady(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (collapsed || !focusSearchRef.current) return;
    focusSearchRef.current = false;
    searchInputRef.current?.focus();
  }, [collapsed]);

  const iconsOnly = collapsed && !mobileOpen;
  const query = searchQuery.trim();

  const { mainGroups, footerGroups, pinnedGroup, resultGroups } = useMemo(() => {
    const list = navItems ?? [];
    const main = list.filter((item) => item.placement !== "footer").map(toGroup);
    const footer = list.filter((item) => item.placement === "footer").map(toGroup);

    /** Drop pins whose route the user can no longer see (permissions change). */
    const navigable = new Set(
      [...main, ...footer].flatMap((group) => group.items.map((item) => item.path)),
    );
    const pins = (bookmarks ?? [])
      .filter((bookmark) => navigable.has(bookmark.path))
      .map((bookmark) => ({
        path: bookmark.path,
        label: bookmark.label,
        icon: findNavIconForPath(list, bookmark.path),
      }));

    const results = query
      ? (filterMenuItemsByQuery(list, query) ?? []).map(toGroup).map((group) => ({
          ...group,
          title: group.title ?? labels.searchResults,
        }))
      : [];

    return {
      mainGroups: main,
      footerGroups: footer,
      pinnedGroup: pins.length ? { id: "pinned", title: labels.pinned, items: pins } : null,
      resultGroups: results,
    };
  }, [navItems, bookmarks, query, labels.pinned, labels.searchResults]);

  const tooltipPlacement = isRtl ? "left" : "right";

  const handleNavigate = (path) => {
    setMobileOpen(false);
    onSearchChange("");
    onNavigate(path);
  };

  const handleBrandClick = () => {
    if (iconsOnly) {
      setCollapsed(false);
      return;
    }
    setMobileOpen(false);
    onBrandClick();
  };

  const handleSearchEnter = () => {
    const sections = resultGroups.map((group) => ({ items: group.items }));
    const target = pickSearchEnterTarget(sections, query);
    if (target) handleNavigate(target);
  };

  const rowProps = {
    selectedPath,
    bookmarkedPaths,
    collapsed: iconsOnly,
    tooltipPlacement,
    onNavigate: handleNavigate,
    onToggleBookmark,
    labels,
  };

  const renderGroup = (group) => (
    <NavGroup
      key={group.id}
      title={group.title}
      action={group.action}
      items={group.items}
      rowProps={rowProps}
    />
  );

  const className = [
    "central-nav",
    collapsed ? "is-collapsed" : "",
    motionReady ? "is-ready" : "",
    mobileOpen ? "is-mobile-open" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      {mobileOpen ? (
        <div
          className="central-nav-backdrop"
          aria-hidden
          onClick={() => setMobileOpen(false)}
        />
      ) : null}
      <aside
        className={className}
        aria-label={labels.nav}
        onKeyDown={(event) => {
          if (event.key === "Escape") setMobileOpen(false);
        }}
      >
        <button
          type="button"
          className="central-nav-brand"
          style={{ height: SHELL_CHROME_HEIGHT_PX, minHeight: SHELL_CHROME_HEIGHT_PX }}
          onClick={handleBrandClick}
          aria-label={brand}
        >
          <span className="central-nav-brand-mark">
            <WorkspaceBrandMark alt={brand} size={26} />
          </span>
          <span className="central-nav-brand-text">
            <span className="central-nav-brand-name" dir="auto">
              {brand}
            </span>
            <span className="central-nav-brand-sub">{consoleLabel}</span>
          </span>
        </button>

        <div className="central-nav-search">
          {iconsOnly ? (
            <Tooltip title={labels.searchAria} placement={tooltipPlacement}>
              <button
                type="button"
                className="central-nav-search-icon"
                aria-label={labels.searchAria}
                onClick={() => {
                  focusSearchRef.current = true;
                  setCollapsed(false);
                }}
              >
                <SearchOutlined />
              </button>
            </Tooltip>
          ) : (
            <Input
              ref={searchInputRef}
              allowClear
              size="small"
              className="central-nav-search-input"
              prefix={<SearchOutlined aria-hidden />}
              placeholder={labels.searchPlaceholder}
              aria-label={labels.searchAria}
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              onPressEnter={handleSearchEnter}
              onKeyDown={(event) => {
                if (event.key === "Escape" && searchQuery) {
                  event.stopPropagation();
                  onSearchChange("");
                }
              }}
            />
          )}
        </div>

        <nav className="central-nav-body app-hide-scrollbar">
          {query && !iconsOnly ? (
            resultGroups.length ? (
              resultGroups.map(renderGroup)
            ) : (
              <p className="central-nav-empty">{labels.noResults}</p>
            )
          ) : (
            <>
              {pinnedGroup
                ? renderGroup({
                    ...pinnedGroup,
                    action: { label: labels.clearAll, onClick: onClearBookmarks },
                  })
                : null}
              {mainGroups.map(renderGroup)}
            </>
          )}
        </nav>

        {footerGroups.length && !(query && !iconsOnly) ? (
          <div className="central-nav-footer">{footerGroups.map(renderGroup)}</div>
        ) : null}
      </aside>
    </>
  );
}
