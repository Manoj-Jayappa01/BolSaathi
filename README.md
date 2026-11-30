# Wine Quality Prediction System

## Project Objective
An end-to-end machine learning project that predicts wine quality from chemical and physicochemical properties.

## Dataset
Place `WineQT.csv` in the same directory as the notebook.

## Target
`quality`

## Important preprocessing
- `Id` is dropped before model training.
- `quality` is the target and is not included in the input features.
- The project uses an 80/20 stratified train-test split with `random_state=42`.

## Models
1. Logistic Regression
2. Random Forest
3. Support Vector Machine
4. K-Nearest Neighbors

## Evaluation
Accuracy, precision, recall, weighted F1-score, classification report, and confusion matrix.

## Improvement
Random Forest is further tuned using GridSearchCV with stratified 5-fold cross-validation.

## Final prediction
The notebook saves `wine_quality_model.pkl` and provides a prediction function that returns:
- Predicted Wine Quality
- Quality Category
- Prediction Confidence

## Run
```bash
pip install -r requirements.txt
jupyter notebook Wine_Quality_Prediction_Complete.ipynb
```

## Quality categories
- 3–4: Poor
- 5: Average
- 6: Good
- 7–8: Excellent
