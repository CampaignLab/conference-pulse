import PanelPage from "./panel-page";
export default async function Page({params}:{params:Promise<{id:string}>}) { return <PanelPage id={(await params).id}/>; }
