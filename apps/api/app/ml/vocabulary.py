"""Vocabulary for chest X-ray findings."""

CHEXPERT_LABELS = [
    "No Finding",
    "Enlarged Cardiomediastinum",
    "Cardiomegaly",
    "Lung Opacity",
    "Lung Lesion",
    "Edema",
    "Consolidation",
    "Pneumonia",
    "Atelectasis",
    "Pneumothorax",
    "Pleural Effusion",
    "Pleural Other",
    "Fracture",
    "Support Devices",
]

ICON_KEYS = {
    label: label.lower().replace(" ", "_") for label in CHEXPERT_LABELS
}

DISPLAY_NAMES = {label: label for label in CHEXPERT_LABELS}
