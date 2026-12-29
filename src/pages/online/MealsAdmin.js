import React, { Suspense, lazy } from "react";
import { useParams } from "react-router-dom";
import MealsAdminLayout from "../../components/mealsAdmin/MealsAdminLayout";
import Loader from "../../components/Loader";
import { OnlineTilesGrid } from "../../components/OnlineTiles";
import PageHeader from "../../components/PageHeader";

const PAGES = {
  orders: lazy(() => import("./OnlineOrders")),
  kitchen: lazy(() => import("./OnlineKitchen")),
  menu: lazy(() => import("./OnlineMenu")),
  promos: lazy(() => import("./OnlinePromos")),
  topups: lazy(() => import("./OnlineTopups")),
  customers: lazy(() => import("./OnlineCustomers")),
  setup: lazy(() => import("./OnlineSetup")),
};

const Overview = () => {
  document.title = "Weekly Meals admin";
  return (
    <>
      <PageHeader title="Overview" subtitle="This week's menu, orders and the steps due" />
      <OnlineTilesGrid />
    </>
  );
};

/** /meals/admin/:tab - the Weekly Meals admin, separate from the staff Indent app. */
const MealsAdmin = () => {
  const { tab = "overview" } = useParams();
  const Page = PAGES[tab] || Overview;
  return (
    <MealsAdminLayout tab={tab}>
      <Suspense fallback={<Loader />}><Page key={tab} /></Suspense>
    </MealsAdminLayout>
  );
};

export default MealsAdmin;
