/**
 * 启动遮罩。项目没有外部资源要下载，所以这里不等 useProgress，
 * 而是等 Canvas 的 onCreated 事件 —— 用 CSS 过渡淡出，比直接闪现舒服。
 */
export function Loader({ ready }: { ready: boolean }) {
  return (
    <div className={`loader${ready ? ' is-done' : ''}`} aria-hidden={ready}>
      <div className="loader__ring" />
      <p className="loader__text">正在装扮圣诞树</p>
    </div>
  )
}
