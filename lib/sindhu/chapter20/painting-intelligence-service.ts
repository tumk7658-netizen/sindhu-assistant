import {
  SindhuPaintingProject,
  SindhuPaintingEstimate,
} from "./ecosystem-contract";

export class SindhuPaintingIntelligenceService {
  createProject(
    project: SindhuPaintingProject
  ): SindhuPaintingProject {
    if (!project.id.trim() || !project.name.trim()) {
      throw new Error("Painting project identity is required");
    }

    return {
      ...project,
      colors: [...project.colors],
      measurements: project.measurements
        ? { ...project.measurements }
        : undefined,
    };
  }

  estimatePaint(input: {
    project: SindhuPaintingProject;
    coverageSquareFeetPerLitre: number;
    coats: number;
    wastagePercent?: number;
  }): SindhuPaintingEstimate {
    const { project, coverageSquareFeetPerLitre, coats } = input;

    if (
      !project.measurements ||
      !project.measurements.length ||
      !project.measurements.width ||
      coverageSquareFeetPerLitre <= 0 ||
      coats <= 0
    ) {
      throw new Error("Valid measurements, coverage and coats are required");
    }

    const area =
      project.measurements.length *
      project.measurements.width;

    const wastage = Math.max(
      0,
      input.wastagePercent ?? 10
    );

    const litres =
      (area / coverageSquareFeetPerLitre) *
      coats *
      (1 + wastage / 100);

    return {
      projectId: project.id,
      areaSquareFeet: area,
      estimatedLitres: Math.ceil(litres * 100) / 100,
      coats,
      assumptions: [
        "Estimate uses the supplied surface coverage rate",
        "Actual consumption depends on surface condition and application",
        "Doors, windows and openings are not deducted",
        "A site measurement is required for a final quotation",
      ],
    };
  }

  createDesignBrief(input: {
    roomType: string;
    style: string;
    colors: string[];
    finish: string;
    texture?: string;
    specialFeatures?: string[];
  }): string {
    return [
      `Space: ${input.roomType}`,
      `Style: ${input.style}`,
      `Colors: ${input.colors.join(", ")}`,
      `Finish: ${input.finish}`,
      `Texture: ${input.texture ?? "Not specified"}`,
      `Special features: ${(input.specialFeatures ?? []).join(", ")}`,
      "Create a design preview using these specifications.",
    ].join("\n");
  }
}
