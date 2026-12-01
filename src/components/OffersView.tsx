import React from "react";
import {
  OffersWorkspace,
  OffersWorkspaceProps,
} from "../features/offers/components/OffersWorkspace";

export const OffersView: React.FC<OffersWorkspaceProps> = (props) => {
  return <OffersWorkspace {...props} />;
};
