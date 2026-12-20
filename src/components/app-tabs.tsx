import { NativeTabs } from 'expo-router/native-tabs';

export default function AppTabs() {
  return (
    <NativeTabs
      backgroundColor="#FFFFFF"
      indicatorColor="#EEE9FA"
      labelStyle={{ selected: { color: '#201A3B' } }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>முகப்பு</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tabIcons/home.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="personal-manager">
        <NativeTabs.Trigger.Label>Tasks</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="checklist" drawable="ic_menu_agenda" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="vision-intelligence">
        <NativeTabs.Trigger.Label>Vision</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="eye" drawable="ic_menu_view" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="creative-studio">
        <NativeTabs.Trigger.Label>Creative</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="wand.and.stars" drawable="ic_menu_edit" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="explore">
        <NativeTabs.Trigger.Label>வசதிகள்</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tabIcons/explore.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Label>அமைப்புகள்</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="gear" drawable="ic_settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
