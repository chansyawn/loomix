// 配肥页面的图标没有配置表引用，按客户端截图与 UISprite 图集逐一比对确定。
// 生长、健壮、发育复用图鉴页签图标，产出份数与耗时为通用图标。
export const fertilizerIcons = [
  { id: 1, key: "yield", reference: "UISprite/Load/TabIcon/Icon_Common_Tab_Plant" },
  { id: 2, key: "vigor", reference: "UISprite/Load/TabIcon/Tab_Icon_Dishes_001" },
  {
    id: 3,
    key: "maturity",
    reference: "UISprite/Load/TabIcon/Icon_Common_Tab_Organism",
  },
  {
    id: 4,
    key: "output",
    reference: "UISprite/Load/TabIcon/Icon_Common_Tab_New_Crop",
  },
  { id: 5, key: "time", reference: "UISprite/Load/Weather/Img_Common_Countdown_M" },
] as const;
